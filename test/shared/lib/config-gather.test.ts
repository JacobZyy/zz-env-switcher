import type { AppConfig } from '../../../src/shared/types'
import { describe, expect, it } from 'vitest'
import { buildRuntimeData } from '../../../src/shared/lib/config-gather'

const config: AppConfig = {
  version: 1,
  environments: {
    test: { label: '测试', target: '10.0.0.1:8080' },
    sandbox: { label: '沙箱', target: '10.0.0.2:8080' },
    local: { label: '本地', target: '127.0.0.1:{port}' },
  },
  groups: {
    'svc-a': {
      title: '服务A',
      description: 'desc A',
      matchers: ['a.com'],
      enabledEnvs: ['test', 'sandbox', 'local'],
    },
    'svc-b': {
      title: '服务B',
      description: 'desc B',
      matchers: ['b.com', 'b2.com'],
      enabledEnvs: ['test'],
    },
  },
}

describe('buildRuntimeData', () => {
  it('无 selections 时使用第一个 env 和空 machineId', () => {
    const { groups } = buildRuntimeData(config, {})
    const a = groups.find(g => g.name === 'svc-a')!
    expect(a.currentEnv).toBe('test')
    expect(a.currentMachineId).toBe('')
    expect(a.localPort).toBe(3000)
  })

  it('有 selections 时覆盖默认值', () => {
    const { groups } = buildRuntimeData(config, {
      'svc-a': { env: 'sandbox', machineId: 'jacobzy' },
    })
    const a = groups.find(g => g.name === 'svc-a')!
    expect(a.currentEnv).toBe('sandbox')
    expect(a.currentMachineId).toBe('jacobzy')
  })

  it('local 环境替换 {port} 占位符', () => {
    const { groups } = buildRuntimeData(config, {
      'svc-a': { env: 'local', machineId: '', localPort: 4000 },
    })
    const a = groups.find(g => g.name === 'svc-a')!
    const localEnv = a.envs.find(e => e.name === 'local')!
    expect(localEnv.target).toBe('127.0.0.1:4000')
  })

  it('enabledEnvs 中不存在的环境被跳过', () => {
    const cfg: AppConfig = {
      version: 1,
      environments: { test: { label: '测试', target: '1.2.3.4:80' } },
      groups: {
        x: { title: 'X', description: '', matchers: ['x.com'], enabledEnvs: ['test', 'missing'] },
      },
    }
    const { groups } = buildRuntimeData(cfg, {})
    expect(groups[0].envs).toHaveLength(1)
    expect(groups[0].envs[0].name).toBe('test')
  })

  it('groups 顺序与 config.groups 的 key 顺序一致', () => {
    const { groups } = buildRuntimeData(config, {})
    expect(groups.map(g => g.name)).toEqual(['svc-a', 'svc-b'])
  })
})
