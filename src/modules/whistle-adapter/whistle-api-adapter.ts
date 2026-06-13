/**
 * Whistle CGI API Adapter
 *
 * 直接调用 whistle 暴露的 HTTP API 进行规则管理。
 * whistle 在 UI 端口（默认 8899）暴露完整 CGI 接口，无需插件机制。
 *
 * API 文档参考：
 * - POST /cgi-bin/rules/add    写入规则（增量追加）
 * - GET  /cgi-bin/rules/list   列出所有规则集
 * - POST /cgi-bin/rules/delete 删除规则集
 * - POST /cgi-bin/values/set   写入 values
 * - GET  /cgi-bin/values/get   读取 values
 */

export interface WhistleApiOptions {
  /** whistle 服务地址，默认 http://127.0.0.1:8899 */
  baseUrl?: string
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
  private baseUrl: string
  private ruleName: string

  constructor(options: WhistleApiOptions = {}) {
    this.baseUrl = (options.baseUrl ?? 'http://127.0.0.1:8899').replace(/\/+$/, '')
    this.ruleName = options.ruleName ?? 'env-switcher'
  }

  /**
   * 将规则写入 whistle。如果规则集不存在会自动创建。
   * rules/add 是增量追加，所以先删除同名规则集再写入。
   */
  async writeRules(rules: string): Promise<{ success: boolean, error?: string }> {
    try {
      // 先删除旧规则集（忽略不存在的错误）
      await this.deleteRules()

      // 写入新规则
      const res = await fetch(`${this.baseUrl}/cgi-bin/rules/add`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          name: this.ruleName,
          rules,
          selected: 'true',
        }),
      })

      if (!res.ok) {
        return { success: false, error: `HTTP ${res.status}` }
      }

      const data = await res.json() as { ec?: number, em?: string }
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
      await fetch(`${this.baseUrl}/cgi-bin/rules/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ name: this.ruleName }),
      })
    }
    catch {
      // 忽略删除失败
    }
  }

  /** 检查 whistle 连接状态 */
  async checkConnection(): Promise<{ connected: boolean, error?: string }> {
    try {
      const res = await fetch(`${this.baseUrl}/cgi-bin/rules/list`, {
        signal: AbortSignal.timeout(3000),
      })
      if (!res.ok)
        return { connected: false, error: `HTTP ${res.status}` }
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
    const res = await fetch(`${this.baseUrl}/cgi-bin/rules/list`)
    if (!res.ok)
      throw new Error(`HTTP ${res.status}`)
    const data = await res.json() as RulesListResponse
    return data.rules ?? []
  }
}
