import type { MachineInfo, SyncStatus } from '../../shared/types'

export interface WriteRulesResult {
  success: boolean
  error?: string
}

export interface WhistleAdapter {
  /** 将规则写入 Whistle */
  writeRules: (rules: string) => Promise<WriteRulesResult>

  /** 获取当前同步状态 */
  getStatus: () => Promise<SyncStatus>

  /** 获取机器列表 */
  getMachines: () => Promise<MachineInfo[]>
}
