import { invoke } from '@tauri-apps/api/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { WhistleApiAdapter } from '../../../src/modules/whistle-adapter/whistle-api-adapter'

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}))

describe('whistleApiAdapter', () => {
  let adapter: WhistleApiAdapter

  beforeEach(() => {
    adapter = new WhistleApiAdapter({ ruleName: 'test-rules' })
    vi.mocked(invoke).mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('writeRules', () => {
    it('先 delete 再 add，成功时返回 success', async () => {
      const invokeMock = vi.mocked(invoke)
      // delete 调用（错误被吞）
      invokeMock.mockResolvedValueOnce('{}')
      // add 调用
      invokeMock.mockResolvedValueOnce(JSON.stringify({ ec: 0, em: 'ok' }))

      const result = await adapter.writeRules('target matcher')
      expect(result.success).toBe(true)
      expect(invokeMock).toHaveBeenCalledTimes(2)

      // 验证 delete 请求
      expect(invokeMock.mock.calls[0][1]).toMatchObject({
        method: 'POST',
        path: '/cgi-bin/rules/delete',
      })

      // 验证 add 请求
      expect(invokeMock.mock.calls[1][1]).toMatchObject({
        method: 'POST',
        path: '/cgi-bin/rules/add',
      })
      const addBody = (invokeMock.mock.calls[1][1] as { body: string }).body
      const parsed = JSON.parse(addBody)
      expect(parsed.name).toBe('test-rules')
      expect(parsed.value).toBe('target matcher')
      expect(parsed.selected).toBe(true)
    })

    it('whistle 返回 ec!=0 时返回错误', async () => {
      const invokeMock = vi.mocked(invoke)
      invokeMock.mockResolvedValueOnce('{}')
      invokeMock.mockResolvedValueOnce(JSON.stringify({ ec: 1, em: 'bad rule' }))

      const result = await adapter.writeRules('bad')
      expect(result.success).toBe(false)
      expect(result.error).toBe('bad rule')
    })

    it('网络错误时返回失败', async () => {
      vi.mocked(invoke).mockRejectedValue(new Error('connection refused'))

      const result = await adapter.writeRules('rules')
      expect(result.success).toBe(false)
      expect(result.error).toContain('connection refused')
    })
  })

  describe('checkConnection', () => {
    it('whistle 可达时返回 connected: true', async () => {
      vi.mocked(invoke).mockResolvedValueOnce(JSON.stringify({ rules: [] }))

      const result = await adapter.checkConnection()
      expect(result.connected).toBe(true)
    })

    it('whistle 不可达时返回 connected: false', async () => {
      vi.mocked(invoke).mockRejectedValueOnce(new Error('Failed to fetch'))

      const result = await adapter.checkConnection()
      expect(result.connected).toBe(false)
      expect(result.error).toContain('Failed to fetch')
    })
  })

  describe('listRules', () => {
    it('返回规则列表', async () => {
      const rules = [{ name: 'r1', rules: 'line1', selected: true, modified: 0 }]
      vi.mocked(invoke).mockResolvedValueOnce(JSON.stringify({ rules }))

      const result = await adapter.listRules()
      expect(result).toEqual(rules)
    })

    it('invoke 错误时抛异常', async () => {
      vi.mocked(invoke).mockRejectedValueOnce(new Error('HTTP 500'))

      await expect(adapter.listRules()).rejects.toThrow('HTTP 500')
    })
  })

  describe('constructor', () => {
    it('默认 ruleName 为 env-switcher', async () => {
      const a = new WhistleApiAdapter()
      vi.mocked(invoke).mockResolvedValueOnce('{}')
      vi.mocked(invoke).mockResolvedValueOnce(JSON.stringify({ ec: 0 }))

      await a.writeRules('x')

      const addBody = (vi.mocked(invoke).mock.calls[1][1] as { body: string }).body
      const parsed = JSON.parse(addBody)
      expect(parsed.name).toBe('env-switcher')
    })
  })
})
