import type { AppConfig, RuleGroup } from '../../shared/types'

import { useEffect, useRef, useState } from 'react'

interface RuleGroupDialogProps {
  open: boolean
  onClose: () => void
  config: AppConfig
  onSave: (config: AppConfig) => void
}

export default function RuleGroupDialog({ open, onClose, config, onSave }: RuleGroupDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [localConfig, setLocalConfig] = useState<AppConfig>(config)
  const [newGroupName, setNewGroupName] = useState('')
  const [newGroupRules, setNewGroupRules] = useState<Set<string>>(new Set())
  const [editingKey, setEditingKey] = useState<string | null>(null)

  useEffect(() => {
    if (open)
      setLocalConfig(structuredClone(config))
  }, [open, config])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog)
      return
    if (open && !dialog.open)
      dialog.showModal()
    else if (!open && dialog.open)
      dialog.close()
  }, [open])

  const allRuleNames = Object.keys(localConfig.groups)
  const ruleGroupEntries = Object.entries(localConfig.ruleGroups ?? {})

  const createRuleGroup = () => {
    const name = newGroupName.trim()
    if (!name || newGroupRules.size === 0)
      return
    setLocalConfig(prev => ({
      ...prev,
      ruleGroups: { ...prev.ruleGroups, [name]: { name, ruleNames: Array.from(newGroupRules) } },
    }))
    setNewGroupName('')
    setNewGroupRules(new Set())
  }

  const deleteRuleGroup = (key: string) => {
    setLocalConfig((prev) => {
      if (!prev.ruleGroups)
        return prev
      const next = { ...prev.ruleGroups }
      delete next[key]
      return { ...prev, ruleGroups: next }
    })
    if (editingKey === key)
      setEditingKey(null)
  }

  const toggleGroupRule = (name: string) => {
    setNewGroupRules((prev) => {
      const next = new Set(prev)
      if (next.has(name))
        next.delete(name)
      else next.add(name)
      return next
    })
  }

  const startEdit = (key: string, rg: RuleGroup) => {
    setEditingKey(key)
    setNewGroupName(rg.name)
    setNewGroupRules(new Set(rg.ruleNames))
  }

  const saveEdit = () => {
    if (!editingKey)
      return
    const name = newGroupName.trim()
    if (!name || newGroupRules.size === 0)
      return
    setLocalConfig((prev) => {
      const next = { ...prev.ruleGroups }
      // key changed → remove old
      if (editingKey !== name) {
        delete next[editingKey]
        // also delete new key if same name already exists and it's not the one being edited
        if (next[name])
          return prev
      }
      next[name] = { name, ruleNames: Array.from(newGroupRules) }
      return { ...prev, ruleGroups: next }
    })
    setEditingKey(null)
    setNewGroupName('')
    setNewGroupRules(new Set())
  }

  const cancelEdit = () => {
    setEditingKey(null)
    setNewGroupName('')
    setNewGroupRules(new Set())
  }

  const handleSave = () => {
    onSave(localConfig)
    onClose()
  }

  return (
    <dialog ref={dialogRef} className="modal" onClose={onClose}>
      <div className="modal-box max-w-2xl">
        <h3 className="text-lg font-bold">聚合组管理</h3>

        <div className="space-y-4 py-4">
          <p className="text-base-content/60 text-xs">将多条规则打包为聚合组，批量编辑时可一键选择组内所有规则。</p>

          {/* Existing rule groups */}
          {ruleGroupEntries.length > 0
            ? (
                <div className="space-y-2">
                  {ruleGroupEntries.map(([key, rg]) => (
                    <div
                      key={key}
                      className={`border-base-300 rounded-lg border p-3 ${editingKey === key ? 'border-primary bg-primary/5' : 'bg-base-200'}`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{rg.name}</span>
                        <span className="text-base-content/40 text-xs">
                          (
                          {rg.ruleNames.length}
                          {' '}
                          条规则)
                        </span>
                        <div className="flex-1" />
                        {editingKey !== key && (
                          <>
                            <button onClick={() => startEdit(key, rg)} className="btn btn-ghost btn-xs">
                              编辑
                            </button>
                            <button
                              onClick={() => deleteRuleGroup(key)}
                              className="btn btn-ghost btn-xs text-error opacity-50 hover:opacity-100"
                            >
                              删除
                            </button>
                          </>
                        )}
                      </div>
                      {editingKey === key
                        ? (
                            <div className="mt-3 space-y-2">
                              <input
                                type="text"
                                value={newGroupName}
                                onChange={e => setNewGroupName(e.target.value)}
                                placeholder="聚合组名称"
                                className="input input-sm input-bordered focus:border-primary w-full focus:ring-0 focus:outline-none"
                              />
                              <div className="text-base-content/50 text-xs">选择规则:</div>
                              <div className="flex max-h-40 flex-wrap gap-x-4 gap-y-1 overflow-y-auto">
                                {allRuleNames.map(name => (
                                  <label key={name} className="flex cursor-pointer items-center gap-1 text-xs">
                                    <input
                                      type="checkbox"
                                      checked={newGroupRules.has(name)}
                                      onChange={() => toggleGroupRule(name)}
                                      className="checkbox checkbox-xs checkbox-primary"
                                    />
                                    <span className="font-mono">{localConfig.groups[name]?.host ?? name}</span>
                                  </label>
                                ))}
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={saveEdit}
                                  disabled={!newGroupName.trim() || newGroupRules.size === 0}
                                  className="btn btn-sm btn-primary"
                                >
                                  保存
                                </button>
                                <button onClick={cancelEdit} className="btn btn-sm btn-ghost">
                                  取消
                                </button>
                              </div>
                            </div>
                          )
                        : (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {rg.ruleNames.map(rn => (
                                <span key={rn} className="badge badge-sm badge-ghost font-mono">
                                  {localConfig.groups[rn]?.host ?? rn}
                                </span>
                              ))}
                            </div>
                          )}
                    </div>
                  ))}
                </div>
              )
            : (
                <p className="text-base-content/40 py-6 text-center text-sm">暂无聚合组</p>
              )}

          {/* Create new group */}
          {editingKey === null && allRuleNames.length > 0 && (
            <div className="border-base-300 space-y-3 rounded-xl border p-4">
              <h4 className="text-sm font-medium">新建聚合组</h4>
              <input
                type="text"
                value={newGroupName}
                onChange={e => setNewGroupName(e.target.value)}
                placeholder="聚合组名称（如：骑行店开发）"
                className="input input-sm input-bordered focus:border-primary w-full focus:ring-0 focus:outline-none"
              />
              <div className="text-base-content/50 text-xs">选择规则:</div>
              <div className="flex max-h-40 flex-wrap gap-x-4 gap-y-1 overflow-y-auto">
                {allRuleNames.map(name => (
                  <label key={name} className="flex cursor-pointer items-center gap-1 text-xs">
                    <input
                      type="checkbox"
                      checked={newGroupRules.has(name)}
                      onChange={() => toggleGroupRule(name)}
                      className="checkbox checkbox-xs checkbox-primary"
                    />
                    <span className="font-mono">{localConfig.groups[name]?.host ?? name}</span>
                  </label>
                ))}
              </div>
              <button
                onClick={createRuleGroup}
                disabled={!newGroupName.trim() || newGroupRules.size === 0}
                className="btn btn-sm btn-primary w-full"
              >
                创建聚合组
              </button>
            </div>
          )}

          {allRuleNames.length === 0 && (
            <p className="text-base-content/40 text-center text-xs">请先在规则管理中添加规则</p>
          )}
        </div>

        <div className="modal-action">
          <button onClick={onClose} className="btn btn-ghost">
            关闭
          </button>
          <button onClick={handleSave} className="btn btn-primary">
            保存
          </button>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button>close</button>
      </form>
    </dialog>
  )
}
