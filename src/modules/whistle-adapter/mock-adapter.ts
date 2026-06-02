import type { MachineInfo, SyncStatus } from '../../shared/types'
import type { WhistleAdapter, WriteRulesResult } from './adapter'

/**
 * Mock Whistle 适配器实现
 */

export class MockWhistleAdapter implements WhistleAdapter {
  private synced: boolean = true

  async writeRules(rules: string): Promise<WriteRulesResult> {
    await delay(300)
    this.synced = true
    console.warn('[MockAdapter] Rules written:')
    console.warn(rules)
    return { success: true }
  }

  async getStatus(): Promise<SyncStatus> {
    return {
      isSynced: this.synced,
      ruleTarget: 'Default Rules',
      lastSyncAt: this.synced ? new Date().toISOString() : undefined,
    }
  }

  async getMachines(): Promise<MachineInfo[]> {
    await delay(200)
    return []
  }

  markPending(): void {
    this.synced = false
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export const mockAdapter = new MockWhistleAdapter()
