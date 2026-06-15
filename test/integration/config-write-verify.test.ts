import type { AppConfig, EnvName } from '../../src/shared/types'

import { describe, expect, it } from 'vitest'
import { generateAllRules } from '../../src/modules/rules-generator/rules-generator'
import { buildRuntimeData } from '../../src/shared/lib/config-gather'

const REAL_CONFIG: AppConfig = {
  version: 2,
  groups: {
    'app.zhuanzhuan.com': {
      host: 'app.zhuanzhuan.com',
      enabledEnvs: ['test', 'sandbox', 'local'],
    },
    'bmadmin.zhuanspirit.com': {
      host: 'bmadmin.zhuanspirit.com',
      enabledEnvs: ['test', 'sandbox'],
    },
    '*/u/bm-consign': {
      host: '*/u/bm-consign',
      enabledEnvs: ['test', 'sandbox', 'local'],
    },
    '*/recycle': {
      host: '*/recycle',
      enabledEnvs: ['test', 'sandbox', 'local'],
    },
  },
}

/** 只保留指定环境激活的组 */
function buildForEnv(env: EnvName, machineId = 'stable', localPort = 8080) {
  const selections: Record<string, { env: string, machineId: string, localPort?: number }> = {}
  for (const [name, group] of Object.entries(REAL_CONFIG.groups)) {
    if (group.enabledEnvs.includes(env)) {
      selections[name] = { env, machineId, localPort }
    }
  }
  const { groups } = buildRuntimeData(REAL_CONFIG, selections)
  const activeGroups = groups.filter(g => g.currentEnv === env)
  return { groups: activeGroups, rules: generateAllRules(activeGroups) }
}

describe('配置写入验证 — 每种环境方案', () => {
  describe('test 环境（稳定机器）', () => {
    it('生成的规则 target 为 192.168.170.88，无 reqHeaders', () => {
      const { rules } = buildForEnv('test', 'stable')
      const lines = rules.split('\n').filter(Boolean)

      expect(lines.length).toBeGreaterThan(0)
      for (const line of lines) {
        expect(line).not.toContain('reqHeaders://')
        expect(line.startsWith('192.168.170.88 ')).toBe(true)
      }
      expect(rules).toContain('192.168.170.88 app.zhuanzhuan.com')
    })
  })

  describe('sandbox 环境（稳定机器）', () => {
    it('生成的规则 target 为 10.9.31.195，无 reqHeaders', () => {
      const { rules } = buildForEnv('sandbox', 'stable')
      const lines = rules.split('\n').filter(Boolean)

      expect(lines.length).toBeGreaterThan(0)
      for (const line of lines) {
        expect(line).not.toContain('reqHeaders://')
        expect(line.startsWith('10.9.31.195 ')).toBe(true)
      }
    })
  })

  describe('sandbox 环境 + 指定 RouteTag', () => {
    it('生成的规则注入 Global-Route-Tag header', () => {
      const { rules } = buildForEnv('sandbox', 'jacobzy')
      const lines = rules.split('\n').filter(Boolean)

      expect(lines.length).toBeGreaterThan(0)
      for (const line of lines) {
        expect(line).toContain('reqHeaders://')
        expect(line).toContain('"Global-Route-Tag":"jacobzy"')
        expect(line.startsWith('10.9.31.195 ')).toBe(true)
      }
    })
  })

  describe('local 环境', () => {
    it('生成的规则 target 为 127.0.0.1:port，无 reqHeaders', () => {
      const { rules } = buildForEnv('local', 'stable', 8080)
      const lines = rules.split('\n').filter(Boolean)

      expect(lines.length).toBeGreaterThan(0)
      for (const line of lines) {
        expect(line).not.toContain('reqHeaders://')
        expect(line.startsWith('127.0.0.1:8080 ')).toBe(true)
      }
    })

    it('local 环境 + 指定机器也不注入 reqHeaders', () => {
      const { rules } = buildForEnv('local', 'jacobzy', 5173)

      for (const line of rules.split('\n').filter(Boolean)) {
        expect(line).not.toContain('reqHeaders://')
        expect(line.startsWith('127.0.0.1:5173 ')).toBe(true)
      }
    })

    it('不同端口正确替换 {port} 占位符', () => {
      for (const port of [3000, 8080, 5173, 10072]) {
        const { rules } = buildForEnv('local', 'stable', port)
        for (const line of rules.split('\n').filter(Boolean)) {
          expect(line.startsWith(`127.0.0.1:${port} `)).toBe(true)
        }
      }
    })
  })

  describe('默认端口', () => {
    it('未指定端口时默认为 8080', () => {
      const selections: Record<string, { env: string, machineId: string }> = {
        'app.zhuanzhuan.com': { env: 'local', machineId: 'stable' },
      }
      const { groups } = buildRuntimeData(REAL_CONFIG, selections)
      expect(groups[0].localPort).toBe(8080)
    })
  })

  describe('多组混合环境', () => {
    it('不同组可设不同环境', () => {
      const selections: Record<string, { env: string, machineId: string, localPort?: number }> = {
        'app.zhuanzhuan.com': { env: 'sandbox', machineId: 'jacobzy' },
        '*/u/bm-consign': { env: 'test', machineId: 'stable' },
        '*/recycle': { env: 'local', machineId: 'stable', localPort: 3000 },
      }
      const { groups } = buildRuntimeData(REAL_CONFIG, selections)
      const rules = generateAllRules(groups)

      expect(rules).toContain('10.9.31.195 app.zhuanzhuan.com reqHeaders://{"Global-Route-Tag":"jacobzy"}')
      expect(rules).toContain('192.168.170.88 */u/bm-consign')
      expect(rules).toContain('127.0.0.1:3000 */recycle')
    })
  })

  describe('额外规则', () => {
    it('附加额外规则正确追加到规则行', () => {
      const selections: Record<string, { env: string, machineId: string, extraRules?: any[] }> = {
        'app.zhuanzhuan.com': {
          env: 'test',
          machineId: 'stable',
          extraRules: [
            { id: '1', type: 'resHeaders', value: '{"X-Custom":"val"}' },
            { id: '2', type: 'includeFilter', value: 'm:GET' },
          ],
        },
      }
      const { groups } = buildRuntimeData(REAL_CONFIG, selections)
      const rules = generateAllRules(groups)

      expect(rules).toContain('192.168.170.88 app.zhuanzhuan.com resHeaders://{"X-Custom":"val"} includeFilter://m:GET')
    })
  })

  describe('规则格式合规性', () => {
    it('每行格式: target host [reqHeaders://json] [extraType://value]', () => {
      const selections: Record<string, { env: string, machineId: string, extraRules?: any[] }> = {
        'app.zhuanzhuan.com': {
          env: 'sandbox',
          machineId: 'lutong',
          extraRules: [{ id: '1', type: 'statusCode', value: '302' }],
        },
      }
      const { groups } = buildRuntimeData(REAL_CONFIG, selections)
      const rules = generateAllRules(groups)
      const lines = rules.split('\n').filter(Boolean)

      for (const line of lines) {
        const parts = line.split(/\s+/)
        expect(parts.length).toBeGreaterThanOrEqual(2)
        expect(parts[0]).toMatch(/^\d+\.\d+\.\d+\.\d+(:\d+)?$/)
      }
    })

    it('不包含 {port} 未替换占位符', () => {
      for (const env of ['test', 'sandbox', 'local'] as EnvName[]) {
        const { rules } = buildForEnv(env, 'stable', 3000)
        expect(rules).not.toContain('{port}')
      }
    })
  })
})
