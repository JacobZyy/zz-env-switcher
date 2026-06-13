import type { GroupRuntime } from '../../../src/shared/types'
import { describe, expect, it } from 'vitest'
import { generateAllRules, generateGroupRules } from '../../../src/modules/rules-generator/rules-generator'

function makeGroup(overrides: Partial<GroupRuntime> = {}): GroupRuntime {
  return {
    name: 'svc-a',
    title: '服务A',
    description: '',
    matchers: ['a.example.com'],
    envs: [
      { name: 'test', label: '测试', target: '10.0.0.1:8080' },
      { name: 'sandbox', label: '沙箱', target: '10.0.0.2:8080' },
      { name: 'local', label: '本地', target: '127.0.0.1:3000' },
    ],
    currentEnv: 'test',
    currentMachineId: 'stable',
    localPort: 3000,
    ...overrides,
  }
}

describe('generateGroupRules', () => {
  it('stable 机器不需要 reqHeaders', () => {
    const group = makeGroup({ currentMachineId: 'stable', currentEnv: 'test' })
    expect(generateGroupRules(group)).toBe('10.0.0.1:8080 a.example.com')
  })

  it('空 machineId 等同 stable，不加 reqHeaders', () => {
    const group = makeGroup({ currentMachineId: '', currentEnv: 'test' })
    expect(generateGroupRules(group)).toBe('10.0.0.1:8080 a.example.com')
  })

  it('local 环境不加 reqHeaders', () => {
    const group = makeGroup({ currentEnv: 'local', currentMachineId: 'jacobzy' })
    expect(generateGroupRules(group)).toBe('127.0.0.1:3000 a.example.com')
  })

  it('指定机器时注入 Global-Route-Tag header', () => {
    const group = makeGroup({ currentMachineId: 'jacobzy', currentEnv: 'test' })
    const result = generateGroupRules(group)
    expect(result).toBe('10.0.0.1:8080 a.example.com reqHeaders://{"Global-Route-Tag":"jacobzy"}')
  })

  it('sandbox 环境 + 指定机器也注入 header', () => {
    const group = makeGroup({ currentMachineId: 'lutong', currentEnv: 'sandbox' })
    const result = generateGroupRules(group)
    expect(result).toBe('10.0.0.2:8080 a.example.com reqHeaders://{"Global-Route-Tag":"lutong"}')
  })

  it('多个 matcher 时每行一条规则', () => {
    const group = makeGroup({
      matchers: ['a.example.com', 'b.example.com'],
      currentMachineId: 'stable',
      currentEnv: 'test',
    })
    const lines = generateGroupRules(group).split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toBe('10.0.0.1:8080 a.example.com')
    expect(lines[1]).toBe('10.0.0.1:8080 b.example.com')
  })

  it('当前环境不在 envs 列表中时返回占位文本', () => {
    const group = makeGroup({ currentEnv: 'nonexistent' })
    expect(generateGroupRules(group)).toBe('（暂无规则）')
  })
})

describe('generateAllRules', () => {
  it('多个组的规则用换行分隔', () => {
    const groups = [
      makeGroup({ name: 'svc-a', matchers: ['a.com'], currentEnv: 'test' }),
      makeGroup({ name: 'svc-b', matchers: ['b.com'], currentEnv: 'sandbox' }),
    ]
    const result = generateAllRules(groups)
    const lines = result.split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toBe('10.0.0.1:8080 a.com')
    expect(lines[1]).toBe('10.0.0.2:8080 b.com')
  })

  it('空数组返回空字符串', () => {
    expect(generateAllRules([])).toBe('')
  })

  it('环境不匹配的组被过滤掉', () => {
    const groups = [
      makeGroup({ currentEnv: 'test' }),
      makeGroup({ name: 'bad', currentEnv: 'nonexistent' }),
    ]
    const result = generateAllRules(groups)
    expect(result).not.toContain('bad')
    expect(result).toContain('a.example.com')
  })
})
