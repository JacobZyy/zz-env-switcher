import type { MachineInfo } from '../../shared/types'

import { useState } from 'react'

interface MachineSelectorProps {
  machines: MachineInfo[]
  selectedMachineId: string
  onSelect: (machineId: string) => void
  onAddMachine?: (name: string, ip: string) => void
  onRemoveMachine?: (ip: string) => void
  savedMachineIps?: Set<string>
}

export default function MachineSelector({
  machines,
  selectedMachineId,
  onSelect,
  onAddMachine,
  onRemoveMachine,
}: MachineSelectorProps) {
  const [addText, setAddText] = useState('')
  const [addError, setAddError] = useState('')

  const isStable = selectedMachineId === 'stable' || selectedMachineId === ''

  const handleAdd = () => {
    const text = addText.trim()
    if (!text)
      return

    const parts = text.split(/\s+/)
    const name = parts.length > 1 ? parts[0] : text
    const ip = parts.length > 1 ? parts.slice(1).join(' ') : text

    if (machines.some(m => m.ip === ip)) {
      setAddError('已存在')
      return
    }

    onAddMachine?.(name, ip)
    setAddText('')
    setAddError('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleAdd()
    }
    else if (e.key === 'Escape') {
      setAddText('')
      setAddError('')
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        onClick={() => onSelect('stable')}
        className={`btn btn-sm ${isStable ? 'btn-success' : 'btn-ghost btn-outline'}`}
      >
        稳定
      </button>

      {machines.map((machine) => {
        const isSelected = machine.ip === selectedMachineId
        return (
          <div key={machine.ip} className="inline-flex items-center">
            <button
              onClick={() => onSelect(machine.ip)}
              className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-ghost btn-outline'}`}
            >
              {machine.create_name}
              <span className="ml-0.5 opacity-50">{machine.ip}</span>
            </button>
            {onRemoveMachine && (
              <button
                onClick={() => onRemoveMachine(machine.ip)}
                className="btn btn-ghost btn-xs -ml-1 px-1 opacity-40 hover:opacity-100"
                title="删除"
              >
                ×
              </button>
            )}
          </div>
        )
      })}

      {onAddMachine && (
        <input
          type="text"
          value={addText}
          onChange={(e) => {
            setAddText(e.target.value)
            setAddError('')
          }}
          onKeyDown={handleKeyDown}
          onBlur={addText.trim() ? handleAdd : undefined}
          placeholder="名称 IP"
          className="input input-sm input-bordered focus:border-primary w-28 focus:ring-0 focus:outline-none"
        />
      )}
      {addError && <span className="text-error text-sm">{addError}</span>}
    </div>
  )
}
