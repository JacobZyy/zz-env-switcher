// ===== 领域模型类型 =====

/** 环境定义（配置层面）—— 只保留 target，不再包含 headers */
export interface EnvironmentConfig {
  label: string
  target: string
}

/** 业务组定义（配置层面） */
export interface GroupConfig {
  title: string
  description: string
  matchers: string[]
  enabledEnvs: string[]
}

/** 应用配置 */
export interface AppConfig {
  version: number
  environments: Record<string, EnvironmentConfig>
  groups: Record<string, GroupConfig>
}

/** 机器信息（从 beetle API 获取） */
export interface MachineInfo {
  ip: string // RouteTag 值（如 jacobzy、lutong）
  create_name: string // 创建者名字（如 张三）
}

/** 用户选择状态 */
export interface GroupSelection {
  env: string // 环境：test/sandbox/local
  machineId: string // 选中的机器 RouteTag
  localPort?: number // local 端口
}

export type SelectionState = Record<string, GroupSelection>

/** 运行时环境（供 UI 使用） */
export interface EnvironmentRuntime {
  name: string
  label: string
  target: string
}

/** 运行时业务组 */
export interface GroupRuntime {
  name: string
  title: string
  description: string
  matchers: string[]
  envs: EnvironmentRuntime[]
  currentEnv: string
  currentMachineId: string
  localPort: number
}

/** 同步状态 */
export interface SyncStatus {
  isSynced: boolean
  ruleTarget: string
  lastSyncAt?: string
}

/** 第一层：交互状态 */
export interface Layer1State {
  expandedGroups: Set<string>
  selections: SelectionState
}

/** 第二层：同步状态 */
export interface Layer2State {
  syncStatus: SyncStatus
  isWriting: boolean
  lastError?: string
}

export type Layer2Action
  = | { type: 'SET_SYNC_STATUS', status: SyncStatus }
    | { type: 'SET_WRITING', isWriting: boolean }
    | { type: 'SET_ERROR', error: string }
    | { type: 'CLEAR_ERROR' }
    | { type: 'MARK_PENDING' }
