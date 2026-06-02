import type { SyncStatus } from '../types'

interface HeaderProps {
  configPath: string
  syncStatus: SyncStatus
  onOpenBatchEdit: () => void
  onSync: () => void
  groupCount: number
  theme: string
  onThemeChange: (theme: string) => void
}

const themes = [
  { name: 'dim', label: '🔅 Dim' },
  { name: 'light', label: '☀️ 浅色' },
  { name: 'dark', label: '🌙 深色' },
  { name: 'cupcake', label: '🧁 Cupcake' },
  { name: 'nord', label: '❄️ Nord' },
  { name: 'night', label: '🌃 Night' },
]

export default function Header({ configPath, syncStatus, onOpenBatchEdit, onSync, groupCount, theme, onThemeChange }: HeaderProps) {
  const hasGroups = groupCount > 0

  return (
    <div className="navbar bg-base-100 shadow-sm rounded-box">
      <div className="navbar-start gap-2">
        <h1 className="font-bold">环境切换</h1>
        <span className={`badge badge-sm ${syncStatus.isSynced ? 'badge-success' : 'badge-warning'}`}>
          {syncStatus.isSynced ? '已同步' : '有变更'}
        </span>
      </div>
      <div className="navbar-end gap-1.5">
        <div className="dropdown dropdown-end">
          <div tabIndex={0} role="button" className="btn btn-ghost btn-sm btn-square">
            🎨
          </div>
          <ul className="dropdown-content menu bg-base-100 rounded-box z-10 w-36 p-1 shadow-lg">
            {themes.map(t => (
              <li key={t.name}>
                <button
                  className={theme === t.name ? 'active' : ''}
                  onClick={() => onThemeChange(t.name)}
                >
                  {t.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <button
          onClick={onOpenBatchEdit}
          disabled={!hasGroups}
          className="btn btn-primary btn-sm"
        >
          批量编辑
        </button>
        <button
          onClick={onSync}
          disabled={!hasGroups}
          className="btn btn-outline btn-sm"
        >
          同步规则
        </button>
      </div>
    </div>
  )
}
