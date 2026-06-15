import { invoke } from '@tauri-apps/api/core'

export interface WhistleApiOptions {
  /** 规则集名称，默认 'env-switcher' */
  ruleName?: string
}

interface RulesListResponse {
  rules: Array<{
    name: string
    rules: string
    selected: boolean
    modified: number
  }>
}

export class WhistleApiAdapter {
  private ruleName: string

  constructor(options: WhistleApiOptions = {}) {
    this.ruleName = options.ruleName ?? 'env-switcher'
  }

  /**
   * 将规则写入 whistle。如果规则集不存在会自动创建。
   * rules/add 是增量追加，所以先删除同名规则集再写入。
   */
  async writeRules(rules: string): Promise<{ success: boolean, error?: string }> {
    try {
      await this.deleteRules()

      const body = JSON.stringify({
        name: this.ruleName,
        value: rules,
        selected: true,
      })

      const result = await invoke<string>('whistle_request', {
        method: 'POST',
        path: '/cgi-bin/rules/add',
        body,
      })

      const data = JSON.parse(result) as { ec?: number, em?: string }
      if (data.ec !== 0) {
        return { success: false, error: data.em ?? 'whistle 返回错误' }
      }

      return { success: true }
    }
    catch (e) {
      return {
        success: false,
        error: e instanceof Error ? e.message : '无法连接 whistle',
      }
    }
  }

  /** 删除 env-switcher 规则集 */
  async deleteRules(): Promise<void> {
    try {
      const body = JSON.stringify({ name: this.ruleName })
      await invoke('whistle_request', {
        method: 'POST',
        path: '/cgi-bin/rules/delete',
        body,
      })
    }
    catch {
      // 忽略删除失败
    }
  }

  /** 检查 whistle 连接状态 */
  async checkConnection(): Promise<{ connected: boolean, error?: string }> {
    try {
      await invoke<string>('whistle_request', {
        method: 'GET',
        path: '/cgi-bin/rules/list',
      })
      return { connected: true }
    }
    catch (e) {
      return {
        connected: false,
        error: e instanceof Error ? e.message : '无法连接',
      }
    }
  }

  /** 获取当前规则集列表 */
  async listRules(): Promise<RulesListResponse['rules']> {
    const result = await invoke<string>('whistle_request', {
      method: 'GET',
      path: '/cgi-bin/rules/list',
    })
    const data = JSON.parse(result) as RulesListResponse
    return data.rules ?? []
  }
}
