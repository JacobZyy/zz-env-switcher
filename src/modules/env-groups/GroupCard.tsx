import type { ExtraRule, GroupRuntime, MachineInfo } from '../../shared/types'

import { useCallback, useEffect, useState } from 'react'
import { WHISTLE_FILTER_TYPES, WHISTLE_OPERATION_TYPES } from '../../shared/types'

interface GroupCardProps {
  group: GroupRuntime
  machines: MachineInfo[]
  isExpanded: boolean
  onToggle: () => void
  onSwitchEnv: (envName: string) => void
  onSelectMachine: (machineId: string) => void
  onUpdatePort: (port: number) => void
  onAddMachine?: (name: string, ip: string) => void
  onRemoveMachine?: (ip: string) => void
  onAddExtraRule?: (type: string, value: string) => void
  onRemoveExtraRule?: (ruleId: string) => void
}

const envBadgeMap: Record<string, string> = {
  test: 'badge-info',
  sandbox: 'badge-secondary',
  local: 'badge-success',
}

export default function GroupCard({
  group,
  machines,
  isExpanded,
  onToggle,
  onSwitchEnv,
  onSelectMachine,
  onUpdatePort,
  onAddMachine,
  onRemoveMachine,
  onAddExtraRule,
  onRemoveExtraRule,
}: GroupCardProps) {
  const currentEnvData = group.envs.find(e => e.name === group.currentEnv)
  const currentEnvLabel = currentEnvData?.label ?? group.currentEnv

  const isStable = group.currentMachineId === 'stable' || group.currentMachineId === ''
  const currentMachine = isStable ? null : machines.find(m => m.ip === group.currentMachineId)
  const machineDisplay = isStable ? '稳定' : currentMachine ? currentMachine.ip : '未选择'

  return (
    <div className="collapse-arrow border-base-300 bg-base-100 rounded-box collapse border">
      <input
        type="checkbox"
        checked={isExpanded}
        onChange={onToggle}
        className="peer"
        style={{ boxSizing: 'content-box' }}
      />
      <div className="collapse-title flex min-h-0 items-center gap-2 py-2">
        {group.title
          ? (
              <>
                <span className="text-sm font-semibold">{group.title}</span>
                <span className="text-base-content/40 font-mono text-xs">{group.host}</span>
              </>
            )
          : (
              <span className="font-mono text-sm font-semibold">{group.host}</span>
            )}
        <span className="text-base-content/20">·</span>
        <span className="text-base-content/60 text-sm">{machineDisplay}</span>
        <span className="text-base-content/20">·</span>
        <span className={`badge badge-sm ${envBadgeMap[group.currentEnv] ?? 'badge-ghost'}`}>{currentEnvLabel}</span>
        {group.extraRules.length > 0 && (
          <>
            <span className="text-base-content/20">·</span>
            <span className="badge badge-sm badge-accent">
              {group.extraRules.length}
              {' '}
              附加
            </span>
          </>
        )}
      </div>
      <div className="collapse-content space-y-3">
        {/* Machine: row 1 = label + add input, row 2 = tabs */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-base-content/60 text-sm font-medium">机器</span>
            {onAddMachine && <MachineAddInput onAdd={onAddMachine} machines={machines} />}
          </div>
          <MachineTabs
            machines={machines}
            selectedMachineId={group.currentMachineId}
            onSelect={onSelectMachine}
            onRemoveMachine={onRemoveMachine}
          />
        </div>
        {/* Env: tabs + inline port */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base-content/60 text-sm font-medium">环境</span>
          <EnvTabs
            envs={group.envs}
            currentEnv={group.currentEnv}
            localPort={group.localPort}
            onSwitchEnv={onSwitchEnv}
            onUpdatePort={onUpdatePort}
          />
        </div>
        {/* Extra rules */}
        {onAddExtraRule && onRemoveExtraRule && (
          <ExtraRulesSection extraRules={group.extraRules} onAdd={onAddExtraRule} onRemove={onRemoveExtraRule} />
        )}
      </div>
    </div>
  )
}

function MachineTabs({
  machines,
  selectedMachineId,
  onSelect,
  onRemoveMachine,
}: {
  machines: MachineInfo[]
  selectedMachineId: string
  onSelect: (id: string) => void
  onRemoveMachine?: (ip: string) => void
}) {
  const isStable = selectedMachineId === 'stable' || selectedMachineId === ''
  return (
    <div className="flex flex-wrap gap-1.5">
      <button
        onClick={() => onSelect('stable')}
        className={`btn btn-sm ${isStable ? 'btn-success' : 'btn-ghost btn-outline'}`}
      >
        稳定
      </button>
      {machines.map((machine) => {
        const isSelected = machine.ip === selectedMachineId
        return (
          <button
            key={machine.ip}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('[data-remove]')) {
                onRemoveMachine?.(machine.ip)
              }
              else {
                onSelect(machine.ip)
              }
            }}
            className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-ghost btn-outline'}`}
          >
            {machine.ip}
            {onRemoveMachine && (
              <span data-remove className="ml-1 opacity-30 hover:opacity-100">
                ✕
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function MachineAddInput({ onAdd, machines }: { onAdd: (name: string, ip: string) => void, machines: MachineInfo[] }) {
  const [text, setText] = useState('')

  const handleAdd = () => {
    const t = text.trim()
    if (!t)
      return
    if (machines.some(m => m.ip === t))
      return
    onAdd(t, t)
    setText('')
  }

  return (
    <input
      type="text"
      value={text}
      onChange={e => setText(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter')
          handleAdd()
      }}
      onBlur={() => {
        if (text.trim())
          handleAdd()
      }}
      placeholder="RouteTag"
      className="input input-sm input-bordered focus:border-primary w-28 focus:ring-0 focus:outline-none"
    />
  )
}

function EnvTabs({
  envs,
  currentEnv,
  localPort,
  onSwitchEnv,
  onUpdatePort,
}: {
  envs: GroupRuntime['envs']
  currentEnv: string
  localPort: number
  onSwitchEnv: (name: string) => void
  onUpdatePort: (port: number) => void
}) {
  const [port, setPort] = useState(String(localPort))

  useEffect(() => {
    setPort(String(localPort))
  }, [localPort])

  const commitPort = useCallback(() => {
    const num = Number.parseInt(port, 10)
    if (!Number.isNaN(num) && num > 0 && num < 65536) {
      if (num !== localPort)
        onUpdatePort(num)
    }
    else {
      setPort(String(localPort))
    }
  }, [port, localPort, onUpdatePort])

  return (
    <div className="flex items-center gap-2">
      <div role="tablist" className="tabs tabs-box">
        {envs.map(env => (
          <button
            key={env.name}
            role="tab"
            className={`tab tab-sm ${env.name === currentEnv ? 'tab-active' : ''}`}
            onClick={() => onSwitchEnv(env.name)}
          >
            {env.label}
          </button>
        ))}
      </div>
      {currentEnv === 'local' && (
        <input
          type="number"
          value={port}
          onChange={(e) => {
            setPort(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter')
              commitPort()
          }}
          onBlur={commitPort}
          className="input input-sm input-bordered focus:border-primary w-20 focus:ring-0 focus:outline-none"
          min={1}
          max={65535}
          placeholder="端口"
        />
      )}
    </div>
  )
}

function ExtraRulesSection({
  extraRules,
  onAdd,
  onRemove,
}: {
  extraRules: ExtraRule[]
  onAdd: (type: string, value: string) => void
  onRemove: (ruleId: string) => void
}) {
  const [selectedType, setSelectedType] = useState('')
  const [value, setValue] = useState('')

  const allTypes = [...WHISTLE_OPERATION_TYPES, ...WHISTLE_FILTER_TYPES]

  const handleAdd = () => {
    if (!selectedType || !value.trim())
      return
    onAdd(selectedType, value.trim())
    setValue('')
  }

  const currentOption = allTypes.find(t => t.value === selectedType)

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-base-content/60 text-sm font-medium">附加配置</span>
      </div>
      {/* 已有规则列表 */}
      {extraRules.length > 0 && (
        <div className="space-y-1">
          {extraRules.map(rule => (
            <div key={rule.id} className="bg-base-200 flex items-center gap-1 rounded px-2 py-1">
              <span className="badge badge-xs badge-accent">{rule.type}</span>
              <span className="flex-1 truncate font-mono text-xs">{rule.value}</span>
              <button onClick={() => onRemove(rule.id)} className="btn btn-ghost btn-xs opacity-40 hover:opacity-100">
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
      {/* 新增输入行 */}
      <div className="flex items-center gap-1.5">
        <select
          value={selectedType}
          onChange={e => setSelectedType(e.target.value)}
          className="select select-sm select-bordered focus:border-primary w-44 focus:ring-0 focus:outline-none"
        >
          <option value="">选择类型...</option>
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
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter')
              handleAdd()
          }}
          placeholder={currentOption?.placeholder ?? '输入值'}
          className="input input-sm input-bordered focus:border-primary flex-1 focus:ring-0 focus:outline-none"
        />
        <button onClick={handleAdd} disabled={!selectedType || !value.trim()} className="btn btn-sm btn-primary">
          +
        </button>
      </div>
    </div>
  )
}
