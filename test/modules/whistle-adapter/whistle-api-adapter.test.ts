import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WhistleApiAdapter } from '../../../src/modules/whistle-adapter/whistle-api-adapter'

describe('whistleApiAdapter', () => {
  let adapter: WhistleApiAdapter

  beforeEach(() => {
    adapter = new WhistleApiAdapter({ baseUrl: 'http://127.0.0.1:8899', ruleName: 'test-rules' })
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('writeRules', () => {
    it('先 delete 再 add，成功时返回 success', async () => {
      const fetchMock = vi.mocked(fetch)
      // delete 调用
      fetchMock.mockResolvedValueOnce(new Response('{}', { status: 200 }))
      // add 调用
      fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ ec: 0 }), { status: 200 }))

      const result = await adapter.writeRules('target matcher')
      expect(result.success).toBe(true)
      expect(fetchMock).toHaveBeenCalledTimes(2)

      // 验证 delete 请求
      const deleteCall = fetchMock.mock.calls[0]
      expect(deleteCall[0]).toContain('/cgi-bin/rules/delete')

      // 验证 add 请求
      const addCall = fetchMock.mock.calls[1]
      expect(addCall[0]).toContain('/cgi-bin/rules/add')
      const body = addCall[1]?.body as URLSearchParams
      expect(body.get('name')).toBe('test-rules')
      expect(body.get('rules')).toBe('target matcher')
      expect(body.get('selected')).toBe('true')
    })

    it('whistle 返回 ec!=0 时返回错误', async () => {
      const fetchMock = vi.mocked(fetch)
      fetchMock.mockResolvedValueOnce(new Response('{}', { status: 200 }))
      fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ ec: 1, em: 'bad rule' }), { status: 200 }))

      const result = await adapter.writeRules('bad')
      expect(result.success).toBe(false)
      expect(result.error).toBe('bad rule')
    })

    it('网络错误时返回失败', async () => {
      const fetchMock = vi.mocked(fetch)
      // writeRules 内部先调 deleteRules（catch 吞掉），再调 add；全部 reject 才能覆盖
      fetchMock.mockRejectedValue(new TypeError('fetch failed'))

      const result = await adapter.writeRules('rules')
      expect(result.success).toBe(false)
      expect(result.error).toContain('fetch failed')
    })
  })

  describe('checkConnection', () => {
    it('whistle 可达时返回 connected: true', async () => {
      vi.mocked(fetch).mockResolvedValueOnce(new Response('[]', { status: 200 }))

      const result = await adapter.checkConnection()
      expect(result.connected).toBe(true)
    })

    it('whistle 不可达时返回 connected: false', async () => {
      vi.mocked(fetch).mockRejectedValueOnce(new TypeError('fetch failed'))

      const result = await adapter.checkConnection()
      expect(result.connected).toBe(false)
      expect(result.error).toContain('fetch failed')
    })

    it('非 200 响应返回 connected: false', async () => {
      vi.mocked(fetch).mockResolvedValueOnce(new Response('', { status: 502 }))

      const result = await adapter.checkConnection()
      expect(result.connected).toBe(false)
      expect(result.error).toContain('502')
    })
  })

  describe('listRules', () => {
    it('返回规则列表', async () => {
      const rules = [{ name: 'r1', rules: 'line1', selected: true, modified: 0 }]
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(JSON.stringify({ rules }), { status: 200 }),
      )

      const result = await adapter.listRules()
      expect(result).toEqual(rules)
    })

    it('http 错误时抛异常', async () => {
      vi.mocked(fetch).mockResolvedValueOnce(new Response('', { status: 500 }))

      await expect(adapter.listRules()).rejects.toThrow('500')
    })
  })

  describe('constructor', () => {
    it('默认 baseUrl 和 ruleName', () => {
      const a = new WhistleApiAdapter()
      const fetchMock = vi.mocked(fetch)
      fetchMock.mockResolvedValue(new Response(JSON.stringify({ ec: 0 }), { status: 200 }))
      a.writeRules('x')
      const addUrl = fetchMock.mock.calls[0]?.[0] as string
      expect(addUrl).toContain('http://127.0.0.1:8899')
    })
  })
})
