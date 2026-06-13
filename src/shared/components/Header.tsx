import type { SyncStatus } from '../types'

interface HeaderProps {
  syncStatus: SyncStatus
  onOpenBatchEdit: () => void
  onSync: () => void
  groupCount: number
  theme: string
  onThemeChange: (theme: string) => void
  whistleConnected: boolean | null
  isWriting: boolean
}

const themes = [
  { name: 'dim', label: '🔅 Dim' },
  { name: 'light', label: '☀️ 浅色' },
  { name: 'dark', label: '🌙 深色' },
  { name: 'cupcake', label: '🧁 Cupcake' },
  { name: 'nord', label: '❄️ Nord' },
  { name: 'night', label: '🌃 Night' },
]

export default function Header({
  syncStatus,
  onOpenBatchEdit,
  onSync,
  groupCount,
  theme,
  onThemeChange,
  whistleConnected,
  isWriting,
}: HeaderProps) {
  const hasGroups = groupCount > 0

  return (
    <div className="navbar bg-base-100 shadow-sm rounded-box">
      <div className="navbar-start gap-2">
        <h1 className="font-bold">环境切换</h1>

        {/* whistle 连接状态 */}
        {whistleConnected === null && (
          <span className="badge badge-sm badge-ghost">检查中…</span>
        )}
        {whistleConnected === true && (
          <span className="badge badge-sm badge-success">whistle 已连接</span>
        )}
        {whistleConnected === false && (
          <span className="badge badge-sm badge-error">whistle 未连接</span>
        )}

        {/* 同步状态 */}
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
          disabled={!hasGroups || isWriting}
          className={`btn btn-outline btn-sm ${isWriting ? 'loading' : ''}`}
        >
          {isWriting ? '同步中…' : '同步规则'}
        </button>
      </div>
    </div>
  )
}
