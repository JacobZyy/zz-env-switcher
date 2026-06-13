import type { GroupRuntime, MachineInfo } from '../../shared/types'
import { useCallback, useState } from 'react'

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
}: GroupCardProps) {
  const currentEnvData = group.envs.find(e => e.name === group.currentEnv)
  const currentEnvLabel = currentEnvData?.label ?? group.currentEnv

  const isStable = group.currentMachineId === 'stable' || group.currentMachineId === ''
  const currentMachine = isStable ? null : machines.find(m => m.ip === group.currentMachineId)
  const machineDisplay = isStable ? '稳定' : currentMachine ? currentMachine.ip : '未选择'

  return (
    <div className="collapse collapse-arrow border border-base-300 bg-base-100 rounded-box">
      <input
        type="checkbox"
        checked={isExpanded}
        onChange={onToggle}
        className="peer"
        style={{ boxSizing: 'content-box' }}
      />
      <div className="collapse-title flex items-center gap-2 py-2 min-h-0">
        <span className="font-semibold">{group.title}</span>
        <span className="text-sm text-base-content/40">
          {group.matchers.length}
          条
        </span>
        <span className="text-base-content/20">·</span>
        <span className="text-sm text-base-content/60">{machineDisplay}</span>
        <span className="text-base-content/20">·</span>
        <span className={`badge badge-sm ${envBadgeMap[group.currentEnv] ?? 'badge-ghost'}`}>
          {currentEnvLabel}
        </span>
      </div>
      <div className="collapse-content space-y-3">
        {/* Machine: row 1 = label + add input, row 2 = tabs */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-base-content/60">机器</span>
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
          <span className="text-sm font-medium text-base-content/60">环境</span>
          <EnvTabs
            envs={group.envs}
            currentEnv={group.currentEnv}
            localPort={group.localPort}
            onSwitchEnv={onSwitchEnv}
            onUpdatePort={onUpdatePort}
          />
        </div>
      </div>
    </div>
  )
}

function MachineTabs({ machines, selectedMachineId, onSelect, onRemoveMachine }: {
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
              <span data-remove className="ml-1 opacity-30 hover:opacity-100">✕</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function MachineAddInput({ onAdd, machines }: {
  onAdd: (name: string, ip: string) => void
  machines: MachineInfo[]
}) {
  const [text, setText] = useState('')

  const handleAdd = () => {
    const t = text.trim()
    if (!t)
      return
    if (machines.some(m => m.ip === t))
      return
    // Use input as both name and ip (RouteTag)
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
      className="input input-sm input-bordered w-28 focus:outline-none focus:ring-0 focus:border-primary"
    />
  )
}

function EnvTabs({ envs, currentEnv, localPort, onSwitchEnv, onUpdatePort }: {
  envs: GroupRuntime['envs']
  currentEnv: string
  localPort: number
  onSwitchEnv: (name: string) => void
  onUpdatePort: (port: number) => void
}) {
  const [port, setPort] = useState(String(localPort))

  const handlePortChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value
      setPort(val)
      const num = Number.parseInt(val, 10)
      if (!Number.isNaN(num) && num > 0 && num < 65536) {
        onUpdatePort(num)
      }
    },
    [onUpdatePort],
  )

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
          onChange={handlePortChange}
          className="input input-sm input-bordered w-20 focus:outline-none focus:ring-0 focus:border-primary"
          min={1}
          max={65535}
          placeholder="端口"
        />
      )}
    </div>
  )
}
