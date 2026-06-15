import type { ExtraRule, GroupRuntime, MachineInfo, RuleGroup } from '../../shared/types'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  DEFAULT_LOCAL_PORT,
  FIXED_ENVIRONMENTS,
  WHISTLE_FILTER_TYPES,
  WHISTLE_OPERATION_TYPES,
} from '../../shared/types'
import MachineSelector from './MachineSelector'

interface BatchEditDialogProps {
  open: boolean
  onClose: () => void
  groups: GroupRuntime[]
  machines: MachineInfo[]
  ruleGroups?: Record<string, RuleGroup>
  onApply: (selectedGroupNames: string[], machineId: string, envName: string, extraRules?: ExtraRule[]) => void
  onAddMachine?: (name: string, ip: string) => void
  onRemoveMachine?: (ip: string) => void
  savedMachineIps?: Set<string>
}

export default function BatchEditDialog({
  open,
  onClose,
  groups,
  machines,
  ruleGroups,
  onApply,
  onAddMachine,
  onRemoveMachine,
  savedMachineIps,
}: BatchEditDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [selectedGroups, setSelectedGroups] = useState<Set<string>>(() => new Set())
  const [batchMachineId, setBatchMachineId] = useState('stable')
  const [batchEnv, setBatchEnv] = useState('test')
  const [batchPort, setBatchPort] = useState(DEFAULT_LOCAL_PORT)
  const [batchExtraRules, setBatchExtraRules] = useState<ExtraRule[]>([])

  const allSelected = selectedGroups.size === groups.length && groups.length > 0

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog)
      return
    if (open && !dialog.open) {
      dialog.showModal()
    }
    else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  const toggleGroup = (name: string) => {
    const next = new Set(selectedGroups)
    if (next.has(name))
      next.delete(name)
    else next.add(name)
    setSelectedGroups(next)
  }

  const toggleAll = () => {
    if (allSelected)
      setSelectedGroups(new Set())
    else setSelectedGroups(new Set(groups.map(g => g.name)))
  }

  const selectRuleGroup = (rg: RuleGroup) => {
    setSelectedGroups(prev => new Set([...prev, ...rg.ruleNames]))
  }

  const ruleGroupList = ruleGroups ? Object.values(ruleGroups) : []

  const handleApply = () => {
    if (selectedGroups.size === 0)
      return
    onApply(
      Array.from(selectedGroups),
      batchMachineId,
      batchEnv,
      batchExtraRules.length > 0 ? batchExtraRules : undefined,
    )
    setSelectedGroups(new Set())
    setBatchExtraRules([])
    onClose()
  }

  const batchEnvTarget = useMemo(() => {
    const envConfig = FIXED_ENVIRONMENTS[batchEnv as keyof typeof FIXED_ENVIRONMENTS]
    if (!envConfig)
      return ''
    if (batchEnv === 'local')
      return envConfig.target.replace('{port}', String(batchPort))
    return envConfig.target
  }, [batchEnv, batchPort])

  const previewRules = useMemo(() => {
    const buildRuleLine = (target: string, host: string): string => {
      const needsHeaders = batchMachineId !== 'stable' && batchMachineId !== '' && batchEnv !== 'local'
      let line = `${target} ${host}`
      if (needsHeaders) {
        line += ` reqHeaders://${JSON.stringify({ 'Global-Route-Tag': batchMachineId })}`
      }
      for (const rule of batchExtraRules) {
        line += ` ${rule.type}://${rule.value}`
      }
      return line
    }
    if (selectedGroups.size === 0)
      return '请先选择业务组'
    const lines: string[] = []
    groups.forEach((group) => {
      if (!selectedGroups.has(group.name))
        return
      lines.push(`# ${group.host}`)
      lines.push(buildRuleLine(batchEnvTarget, group.host))
      lines.push('')
    })
    return lines.join('\n').trim()
  }, [selectedGroups, groups, batchEnvTarget, batchMachineId, batchEnv, batchExtraRules])

  const allTypes = [...WHISTLE_OPERATION_TYPES, ...WHISTLE_FILTER_TYPES]

  const addBatchExtraRule = () => {
    const rule: ExtraRule = {
      id: `batch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      type: '',
      value: '',
    }
    setBatchExtraRules([...batchExtraRules, rule])
  }

  const updateBatchExtraRule = (id: string, updates: Partial<ExtraRule>) => {
    setBatchExtraRules(batchExtraRules.map(r => (r.id === id ? { ...r, ...updates } : r)))
  }

  const removeBatchExtraRule = (id: string) => {
    setBatchExtraRules(batchExtraRules.filter(r => r.id !== id))
  }

  return (
    <dialog ref={dialogRef} className="modal" onClose={onClose}>
      <div className="modal-box max-w-2xl">
        <h3 className="text-lg font-bold">批量编辑</h3>

        <div className="space-y-5 py-4">
          {/* Group selection */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-sm font-medium">选择业务组</h4>
              <button onClick={toggleAll} className="btn btn-ghost btn-xs text-primary">
                {allSelected ? '取消全选' : '全选'}
              </button>
            </div>
            {/* Quick-select rule aggregation groups */}
            {ruleGroupList.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {ruleGroupList.map(rg => (
                  <button
                    key={rg.name}
                    onClick={() => selectRuleGroup(rg)}
                    className="btn btn-xs btn-outline btn-accent"
                  >
                    {rg.name}
                    <span className="badge badge-xs badge-accent ml-1">{rg.ruleNames.length}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="border-base-300 max-h-48 overflow-y-auto rounded-lg border">
              {groups.map((group) => {
                const isChecked = selectedGroups.has(group.name)
                const machine = machines.find(m => m.ip === group.currentMachineId)
                const machineLabel
                  = group.currentMachineId === 'stable' || group.currentMachineId === ''
                    ? '稳定'
                    : machine
                      ? machine.ip
                      : group.currentMachineId
                const envLabel = group.envs.find(e => e.name === group.currentEnv)?.label ?? group.currentEnv
                return (
                  <label
                    key={group.name}
                    className={`border-base-300 flex cursor-pointer items-center gap-3 border-b px-4 py-3 transition last:border-0 ${isChecked ? 'bg-primary/5' : 'hover:bg-base-200'}`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleGroup(group.name)}
                      className="checkbox checkbox-sm checkbox-primary"
                    />
                    <div className="flex-1">
                      <span className="font-mono text-sm font-medium">{group.host}</span>
                      <div className="text-base-content/50 mt-0.5 text-xs">
                        {machineLabel}
                        {' '}
                        ·
                        {envLabel}
                      </div>
                    </div>
                  </label>
                )
              })}
            </div>
            <div className="text-base-content/40 mt-1 text-xs">
              已选择
              {selectedGroups.size}
              {' '}
              个业务组
            </div>
          </div>

          {/* Batch settings */}
          <div className="bg-base-200 space-y-4 rounded-xl p-4">
            <h4 className="text-sm font-medium">批量设置为</h4>
            <div>
              <label className="text-base-content/60 mb-1.5 block text-xs font-medium">机器</label>
              <MachineSelector
                machines={machines}
                selectedMachineId={batchMachineId}
                onSelect={setBatchMachineId}
                onAddMachine={onAddMachine}
                onRemoveMachine={onRemoveMachine}
                savedMachineIps={savedMachineIps}
              />
            </div>
            <div>
              <label className="text-base-content/60 mb-1.5 block text-xs font-medium">环境</label>
              <div className="flex flex-wrap items-center gap-3">
                {(['test', 'sandbox', 'local'] as const).map(envName => (
                  <button
                    key={envName}
                    onClick={() => setBatchEnv(envName)}
                    className={`btn btn-sm ${batchEnv === envName ? 'btn-primary' : 'btn-ghost btn-outline'}`}
                  >
                    {FIXED_ENVIRONMENTS[envName].label}
                  </button>
                ))}
                {batchEnv === 'local' && (
                  <div className="flex items-center gap-2">
                    <label className="text-base-content/50 text-xs">端口:</label>
                    <input
                      type="number"
                      value={batchPort}
                      onChange={e => setBatchPort(Number.parseInt(e.target.value) || DEFAULT_LOCAL_PORT)}
                      className="input input-sm input-bordered w-20"
                      min={1}
                      max={65535}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Batch extra rules */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-base-content/60 text-xs font-medium">附加配置</label>
                <button onClick={addBatchExtraRule} className="btn btn-ghost btn-xs text-primary">
                  + 添加
                </button>
              </div>
              {batchExtraRules.length > 0 && (
                <div className="space-y-1">
                  {batchExtraRules.map(rule => (
                    <div key={rule.id} className="flex items-center gap-1">
                      <select
                        value={rule.type}
                        onChange={e => updateBatchExtraRule(rule.id, { type: e.target.value })}
                        className="select select-sm select-bordered focus:border-primary w-40 focus:ring-0 focus:outline-none"
                      >
                        <option value="">选择...</option>
                        <optgroup label="操作">
                          {WHISTLE_OPERATION_TYPES.map(t => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="过滤器">
                          {WHISTLE_FILTER_TYPES.map(t => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                      <input
                        type="text"
                        value={rule.value}
                        onChange={e => updateBatchExtraRule(rule.id, { value: e.target.value })}
                        placeholder={allTypes.find(t => t.value === rule.type)?.placeholder ?? '输入值'}
                        className="input input-sm input-bordered focus:border-primary flex-1 focus:ring-0 focus:outline-none"
                      />
                      <button
                        onClick={() => removeBatchExtraRule(rule.id)}
                        className="btn btn-ghost btn-xs opacity-40 hover:opacity-100"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mockup-code bg-neutral text-neutral-content">
              <div className="flex items-center justify-between px-4 py-1">
                <span className="text-[10px] opacity-50">规则预览</span>
                <span className="text-[10px] opacity-40">
                  {selectedGroups.size}
                  {' '}
                  个业务组
                </span>
              </div>
              <pre className="max-h-40 overflow-y-auto text-xs leading-relaxed">
                <code>{previewRules}</code>
              </pre>
            </div>
          </div>
        </div>

        <div className="modal-action">
          <button onClick={onClose} className="btn btn-ghost">
            取消
          </button>
          <button onClick={handleApply} disabled={selectedGroups.size === 0} className="btn btn-primary">
            确认应用 (
            {selectedGroups.size}
            )
          </button>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button>close</button>
      </form>
    </dialog>
  )
}
