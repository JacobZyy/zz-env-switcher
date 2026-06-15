import { describe, expect, it } from 'vitest'

import { buildRuntimeData } from '../../../src/shared/lib/config-gather'
import type { AppConfig } from '../../../src/shared/types'

const config: AppConfig = {
  version: 2,
  groups: {
    'svc-a': {
      host: 'a.com',
      enabledEnvs: ['test', 'sandbox', 'local']
    },
    'svc-b': {
      host: 'b.com',
      enabledEnvs: ['test']
    }
  }
}

describe('buildRuntimeData', () => {
  it('无 selections 时使用第一个 env 和空 machineId', () => {
    const { groups } = buildRuntimeData(config, {})
    const a = groups.find((g) => g.name === 'svc-a')!
    expect(a.currentEnv).toBe('test')
    expect(a.currentMachineId).toBe('')
    expect(a.localPort).toBe(8080)
  })

  it('有 selections 时覆盖默认值', () => {
    const { groups } = buildRuntimeData(config, {
      'svc-a': { env: 'sandbox', machineId: 'jacobzy' }
    })
    const a = groups.find((g) => g.name === 'svc-a')!
    expect(a.currentEnv).toBe('sandbox')
    expect(a.currentMachineId).toBe('jacobzy')
  })

  it('local 环境替换 {port} 占位符', () => {
    const { groups } = buildRuntimeData(config, {
      'svc-a': { env: 'local', machineId: '', localPort: 4000 }
    })
    const a = groups.find((g) => g.name === 'svc-a')!
    const localEnv = a.envs.find((e) => e.name === 'local')!
    expect(localEnv.target).toBe('127.0.0.1:4000')
  })

  it('extraRules 从 config 读取', () => {
    const cfg: AppConfig = {
      version: 2,
      groups: {
        x: {
          host: 'x.com',
          enabledEnvs: ['test'],
          extraRules: [{ id: 'r1', type: 'cache', value: '3600' }]
        }
      }
    }
    const { groups } = buildRuntimeData(cfg, {})
    expect(groups[0].extraRules).toHaveLength(1)
    expect(groups[0].extraRules[0].type).toBe('cache')
  })

  it('groups 顺序与 config.groups 的 key 顺序一致', () => {
    const { groups } = buildRuntimeData(config, {})
    expect(groups.map((g) => g.name)).toEqual(['svc-a', 'svc-b'])
  })

  it('enabled=false 的组被过滤掉', () => {
    const cfg: AppConfig = {
      version: 2,
      groups: {
        a: { host: 'a.com', enabledEnvs: ['test'] },
        b: { host: 'b.com', enabledEnvs: ['test'], enabled: false },
        c: { host: 'c.com', enabledEnvs: ['test'], enabled: true }
      }
    }
    const { groups } = buildRuntimeData(cfg, {})
    expect(groups.map((g) => g.name)).toEqual(['a', 'c'])
  })

  it('runtime 中 enabled 默认为 true', () => {
    const { groups } = buildRuntimeData(config, {})
    expect(groups.every((g) => g.enabled)).toBe(true)
  })

  it('title 从 config 读取', () => {
    const cfg: AppConfig = {
      version: 2,
      groups: {
        x: { host: 'x.com', title: '我的服务', enabledEnvs: ['test'] }
      }
    }
    const { groups } = buildRuntimeData(cfg, {})
    expect(groups[0].title).toBe('我的服务')
  })
})
