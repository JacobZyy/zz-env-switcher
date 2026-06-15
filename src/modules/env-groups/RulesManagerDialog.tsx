import type { AppConfig, EnvName, GroupConfig } from '../../shared/types'

import { useEffect, useMemo, useRef, useState } from 'react'

interface RulesManagerDialogProps {
  open: boolean
  onClose: () => void
  config: AppConfig
  onSave: (config: AppConfig) => void
}

const ALL_ENVS: EnvName[] = ['test', 'sandbox', 'local']

export default function RulesManagerDialog({ open, onClose, config, onSave }: RulesManagerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [localConfig, setLocalConfig] = useState<AppConfig>(config)
  const [searchQuery, setSearchQuery] = useState('')
  const [newHost, setNewHost] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newEnvs, setNewEnvs] = useState<Set<EnvName>>(new Set(['test', 'sandbox', 'local']))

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

  const toggleEnabled = (name: string) => {
    setLocalConfig(prev => ({
      ...prev,
      groups: { ...prev.groups, [name]: { ...prev.groups[name], enabled: prev.groups[name].enabled === false } },
    }))
  }

  const setEnabledForNames = (names: string[], enabled: boolean) => {
    setLocalConfig((prev) => {
      const groups = { ...prev.groups }
      for (const name of names) {
        if (groups[name])
          groups[name] = { ...groups[name], enabled }
      }
      return { ...prev, groups }
    })
  }

  const invertSelection = (names: string[]) => {
    setLocalConfig((prev) => {
      const groups = { ...prev.groups }
      for (const name of names) {
        if (groups[name])
          groups[name] = { ...groups[name], enabled: groups[name].enabled === false }
      }
      return { ...prev, groups }
    })
  }

  const updateTitle = (name: string, title: string) => {
    setLocalConfig(prev => ({
      ...prev,
      groups: { ...prev.groups, [name]: { ...prev.groups[name], title: title.trim() || undefined } },
    }))
  }

  const removeGroup = (name: string) => {
    setLocalConfig((prev) => {
      const next = { ...prev.groups }
      delete next[name]
      return { ...prev, groups: next }
    })
  }

  const addGroup = () => {
    const host = newHost.trim()
    if (!host || localConfig.groups[host])
      return
    const group: GroupConfig = {
      host,
      title: newTitle.trim() || undefined,
      enabledEnvs: Array.from(newEnvs),
      enabled: true,
    }
    setLocalConfig(prev => ({
      ...prev,
      groups: { ...prev.groups, [host]: group },
    }))
    setNewHost('')
    setNewTitle('')
  }

  const toggleNewEnv = (env: EnvName) => {
    setNewEnvs((prev) => {
      const next = new Set(prev)
      if (next.has(env))
        next.delete(env)
      else next.add(env)
      return next
    })
  }

  const handleSave = () => {
    onSave(localConfig)
    onClose()
  }

  const groupEntries = Object.entries(localConfig.groups)

  const filteredEntries = useMemo(() => {
    if (!searchQuery.trim())
      return groupEntries
    const q = searchQuery.toLowerCase()
    return groupEntries.filter(
      ([, group]) => group.host.toLowerCase().includes(q) || group.title?.toLowerCase().includes(q),
    )
  }, [groupEntries, searchQuery])

  const filteredNames = filteredEntries.map(([name]) => name)

  return (
    <dialog ref={dialogRef} className="modal" onClose={onClose}>
      <div className="modal-box max-w-2xl">
        <h3 className="text-lg font-bold">规则管理</h3>

        <div className="space-y-4 py-4">
          <p className="text-base-content/60 text-xs">勾选的规则将显示在主页并参与同步；取消勾选或移除则不会。</p>

          {/* Search + batch toggle toolbar */}
          {groupEntries.length > 0 && (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="搜索 host 或标题…"
                className="input input-sm input-bordered focus:border-primary flex-1 focus:ring-0 focus:outline-none"
              />
              <button onClick={() => setEnabledForNames(filteredNames, true)} className="btn btn-ghost btn-xs">
                全选
              </button>
              <button onClick={() => invertSelection(filteredNames)} className="btn btn-ghost btn-xs">
                反选
              </button>
            </div>
          )}

          {/* Existing groups */}
          <div className="border-base-300 max-h-96 overflow-y-auto rounded-lg border">
            {filteredEntries.length === 0
              ? (
                  <p className="text-base-content/40 px-4 py-6 text-center text-sm">
                    {groupEntries.length === 0 ? '暂无规则' : '无匹配结果'}
                  </p>
                )
              : (
                  filteredEntries.map(([name, group]) => (
                    <div key={name} className="border-base-300 border-b px-4 py-3 last:border-0">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={group.enabled !== false}
                          onChange={() => toggleEnabled(name)}
                          className="checkbox checkbox-sm checkbox-primary"
                        />
                        <div className="flex-1 overflow-hidden">
                          <span className="font-mono text-sm font-medium">{group.host}</span>
                          <div className="text-base-content/40 mt-0.5 flex gap-1 text-xs">
                            {ALL_ENVS.map(env => (
                              <span key={env} className={group.enabledEnvs.includes(env) ? 'opacity-100' : 'opacity-30'}>
                                {env}
                              </span>
                            ))}
                          </div>
                        </div>
                        <button
                          onClick={() => removeGroup(name)}
                          className="btn btn-ghost btn-xs text-error opacity-50 hover:opacity-100"
                        >
                          移除
                        </button>
                      </div>
                      <input
                        type="text"
                        value={group.title ?? ''}
                        onChange={e => updateTitle(name, e.target.value)}
                        placeholder="标题（可选，留空则显示 host）"
                        className="input input-sm input-bordered focus:border-primary mt-2 w-full focus:ring-0 focus:outline-none"
                      />
                    </div>
                  ))
                )}
          </div>

          {/* Add new group */}
          <div className="bg-base-200 space-y-3 rounded-xl p-4">
            <h4 className="text-sm font-medium">添加新规则</h4>
            <input
              type="text"
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              placeholder="标题（可选）"
              className="input input-sm input-bordered focus:border-primary w-full focus:ring-0 focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newHost}
                onChange={e => setNewHost(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter')
                    addGroup()
                }}
                placeholder="host (如 api.example.com)"
                className="input input-sm input-bordered focus:border-primary flex-1 focus:ring-0 focus:outline-none"
              />
              <button
                onClick={addGroup}
                disabled={!newHost.trim() || !!localConfig.groups[newHost.trim()]}
                className="btn btn-sm btn-primary"
              >
                添加
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base-content/50 text-xs">环境:</span>
              {ALL_ENVS.map(env => (
                <label key={env} className="flex cursor-pointer items-center gap-1 text-xs">
                  <input
                    type="checkbox"
                    checked={newEnvs.has(env)}
                    onChange={() => toggleNewEnv(env)}
                    className="checkbox checkbox-xs checkbox-primary"
                  />
                  {env}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-action">
          <button onClick={onClose} className="btn btn-ghost">
            取消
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
