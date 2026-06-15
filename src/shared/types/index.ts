// ===== 领域模型类型 =====

/** 额外规则配置项 */
export interface ExtraRule {
  id: string
  /** whistle 操作类型（如 resHeaders, statusCode, file, resBody 等） */
  type: string
  /** 操作值 */
  value: string
}

/** 环境定义（固定 3 个，硬编码） */
export type EnvName = 'test' | 'sandbox' | 'local'

export interface EnvironmentConfig {
  label: string
  target: string
}

/** 业务组定义（配置层面）—— 一个 host 一个组 */
export interface GroupConfig {
  host: string
  /** 可选标题，为空时 UI 展示 host */
  title?: string
  enabledEnvs: EnvName[]
  extraRules?: ExtraRule[]
  /** 是否启用（显示在主页并参与同步），默认 true */
  enabled?: boolean
}

/** 规则聚合组 —— 将多条规则打包，便于批量编辑时快选 */
export interface RuleGroup {
  name: string
  ruleNames: string[]
}

/** 应用配置 */
export interface AppConfig {
  version: number
  groups: Record<string, GroupConfig>
  /** 规则聚合组 */
  ruleGroups?: Record<string, RuleGroup>
}

/** 机器信息（从 beetle API 获取） */
export interface MachineInfo {
  ip: string // RouteTag 值（如 jacobzy、lutong）
  create_name: string // 创建者名字（如 张三）
}

/** 额外规则配置项（运行时） */
export interface ExtraRuleRuntime extends ExtraRule {}

/** 用户选择状态 */
export interface GroupSelection {
  env: EnvName // 环境：test/sandbox/local
  machineId: string // 选中的机器 RouteTag
  localPort: number // local 端口，默认 8080
  extraRules: ExtraRule[] // 额外规则配置
}

export type SelectionState = Record<string, GroupSelection>

/** 运行时环境（供 UI 使用） */
export interface EnvironmentRuntime {
  name: EnvName
  label: string
  target: string
}

/** 固定环境列表 */
export const FIXED_ENVIRONMENTS: Record<EnvName, EnvironmentConfig> = {
  test: { label: '测试', target: '192.168.170.88' },
  sandbox: { label: '沙箱', target: '10.9.31.195' },
  local: { label: '本地', target: '127.0.0.1:{port}' },
}

export const DEFAULT_LOCAL_PORT = 8080

/** 运行时业务组 */
export interface GroupRuntime {
  name: string
  host: string
  title?: string
  enabled: boolean
  envs: EnvironmentRuntime[]
  extraRules: ExtraRuleRuntime[]
  currentEnv: EnvName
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

/** whistle 操作类型选项（排除 reqHeaders，它与环境/机器绑定） */
export const WHISTLE_OPERATION_TYPES: { value: string, label: string, placeholder: string }[] = [
  { value: 'resHeaders', label: '响应头 (resHeaders)', placeholder: '{"X-Custom":"value"} 或 key=value' },
  { value: 'statusCode', label: '状态码 (statusCode)', placeholder: '302' },
  { value: 'redirect', label: '重定向 (redirect)', placeholder: 'https://example.com/new-path' },
  { value: 'file', label: '本地文件 (file)', placeholder: '/path/to/file 或 ({"key":"val"})' },
  { value: 'resBody', label: '响应体替换 (resBody)', placeholder: '{"result":"ok"} 或文件路径' },
  { value: 'resType', label: '响应Content-Type (resType)', placeholder: 'application/json' },
  { value: 'resMerge', label: '响应合并 (resMerge)', placeholder: '{"extra":"field"}' },
  { value: 'reqDelay', label: '请求延迟 (reqDelay)', placeholder: '3000 (毫秒)' },
  { value: 'resDelay', label: '响应延迟 (resDelay)', placeholder: '3000 (毫秒)' },
  { value: 'reqCookies', label: '请求Cookie (reqCookies)', placeholder: '{"key":"value"}' },
  { value: 'resCookies', label: '响应Cookie (resCookies)', placeholder: '{"key":"value"}' },
  { value: 'cache', label: '缓存 (cache)', placeholder: '3600 (秒)' },
  { value: 'attachment', label: '下载 (attachment)', placeholder: 'filename.pdf' },
  { value: 'resCors', label: '跨域 (resCors)', placeholder: '*' },
  { value: 'html', label: 'HTML插入 (html)', placeholder: '{vConsole.html}' },
  { value: 'log', label: '日志 (log)', placeholder: 'log-tag-name' },
  { value: 'exportsUrl', label: '导出URL (exportsUrl)', placeholder: 'https://example.com/report' },
]

/** 过滤器类型选项 */
export const WHISTLE_FILTER_TYPES: { value: string, label: string, placeholder: string }[] = [
  { value: 'includeFilter', label: '包含过滤 (includeFilter)', placeholder: '*/api/* 或 m:GET' },
  { value: 'excludeFilter', label: '排除过滤 (excludeFilter)', placeholder: '*/static/* 或 m:POST' },
]
