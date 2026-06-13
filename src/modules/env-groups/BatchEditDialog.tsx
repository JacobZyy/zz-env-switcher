import type { GroupRuntime, MachineInfo } from '../../shared/types'
import { useEffect, useMemo, useRef, useState } from 'react'
import MachineSelector from './MachineSelector'

interface BatchEditDialogProps {
  open: boolean
  onClose: () => void
  groups: GroupRuntime[]
  machines: MachineInfo[]
  onApply: (selectedGroupNames: string[], machineId: string, envName: string) => void
  onAddMachine?: (name: string, ip: string) => void
  onRemoveMachine?: (ip: string) => void
  savedMachineIps?: Set<string>
}

export default function BatchEditDialog({ open, onClose, groups, machines, onApply, onAddMachine, onRemoveMachine, savedMachineIps }: BatchEditDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [selectedGroups, setSelectedGroups] = useState<Set<string>>(() => new Set())
  const [batchMachineId, setBatchMachineId] = useState('stable')
  const [batchEnv, setBatchEnv] = useState('test')
  const [batchPort, setBatchPort] = useState(3000)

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

  const handleApply = () => {
    if (selectedGroups.size === 0)
      return
    onApply(Array.from(selectedGroups), batchMachineId, batchEnv)
    setSelectedGroups(new Set())
    onClose()
  }

  const batchEnvTarget = useMemo(() => {
    if (batchEnv === 'local')
      return `0.0.0.0:${batchPort}`
    // Derive target from groups' env data instead of hardcoding
    const envTargets: Record<string, string> = {}
    groups.forEach((g) => {
      g.envs.forEach((e) => {
        if (e.name !== 'local')
          envTargets[e.name] = e.target
      })
    })
    return envTargets[batchEnv] ?? ''
  }, [batchEnv, batchPort, groups])

  const previewRules = useMemo(() => {
    const buildRuleLine = (target: string, matcher: string): string => {
      const needsHeaders = batchMachineId !== 'stable' && batchMachineId !== '' && batchEnv !== 'local'
      if (!needsHeaders)
        return `${target} ${matcher}`
      return `${target} ${matcher} reqHeaders://${JSON.stringify({ 'Global-Route-Tag': batchMachineId })}`
    }
    if (selectedGroups.size === 0)
      return '请先选择业务组'
    const lines: string[] = []
    groups.forEach((group) => {
      if (!selectedGroups.has(group.name))
        return
      lines.push(`# ${group.title}`)
      group.matchers.forEach((matcher) => {
        lines.push(buildRuleLine(batchEnvTarget, matcher))
      })
      lines.push('')
    })
    return lines.join('\n').trim()
  }, [selectedGroups, groups, batchEnvTarget, batchMachineId, batchEnv])

  return (
    <dialog ref={dialogRef} className="modal" onClose={onClose}>
      <div className="modal-box max-w-2xl">
        <h3 className="text-lg font-bold">批量编辑</h3>

        <div className="py-4 space-y-5">
          {/* Group selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-medium">选择业务组</h4>
              <button onClick={toggleAll} className="btn btn-ghost btn-xs text-primary">
                {allSelected ? '取消全选' : '全选'}
              </button>
            </div>
            <div className="max-h-48 overflow-y-auto rounded-lg border border-base-300">
              {groups.map((group) => {
                const isChecked = selectedGroups.has(group.name)
                const machine = machines.find(m => m.ip === group.currentMachineId)
                const machineLabel = group.currentMachineId === 'stable' || group.currentMachineId === ''
                  ? '稳定'
                  : machine ? machine.create_name : group.currentMachineId
                return (
                  <label
                    key={group.name}
                    className={`flex cursor-pointer items-center gap-3 border-b border-base-300 px-4 py-3 transition last:border-0 ${isChecked ? 'bg-primary/5' : 'hover:bg-base-200'}`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleGroup(group.name)}
                      className="checkbox checkbox-sm checkbox-primary"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{group.title}</span>
                        <span className="text-xs text-base-content/40">
                          {group.matchers.length}
                          {' '}
                          条规则
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-base-content/50">
                        {machineLabel}
                        {' '}
                        ·
                        {group.currentEnv}
                      </div>
                    </div>
                  </label>
                )
              })}
            </div>
            <div className="mt-1 text-xs text-base-content/40">
              已选择
              {selectedGroups.size}
              {' '}
              个业务组
            </div>
          </div>

          {/* Batch settings */}
          <div className="rounded-xl bg-base-200 p-4">
            <h4 className="mb-3 text-sm font-medium">批量设置为</h4>
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-base-content/60">机器</label>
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
                <label className="mb-1.5 block text-xs font-medium text-base-content/60">环境</label>
                <div className="flex flex-wrap items-center gap-3">
                  {['test', 'sandbox', 'local'].map(envName => (
                    <button
                      key={envName}
                      onClick={() => setBatchEnv(envName)}
                      className={`btn btn-sm ${batchEnv === envName ? 'btn-primary' : 'btn-ghost btn-outline'}`}
                    >
                      {envName === 'test' && '测试'}
                      {envName === 'sandbox' && '沙箱'}
                      {envName === 'local' && '本地'}
                    </button>
                  ))}
                  {batchEnv === 'local' && (
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-base-content/50">端口:</label>
                      <input
                        type="number"
                        value={batchPort}
                        onChange={e => setBatchPort(Number.parseInt(e.target.value) || 3000)}
                        className="input input-sm input-bordered w-20"
                        min={1}
                        max={65535}
                      />
                    </div>
                  )}
                </div>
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
                <pre className="max-h-40 overflow-y-auto text-xs leading-relaxed"><code>{previewRules}</code></pre>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-action">
          <button onClick={onClose} className="btn btn-ghost">取消</button>
          <button
            onClick={handleApply}
            disabled={selectedGroups.size === 0}
            className="btn btn-primary"
          >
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
