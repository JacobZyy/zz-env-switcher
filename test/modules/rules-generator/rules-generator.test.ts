import { describe, expect, it } from 'vitest'

import { generateAllRules, generateGroupRules } from '../../../src/modules/rules-generator/rules-generator'
import type { GroupRuntime } from '../../../src/shared/types'

function makeGroup(overrides: Partial<GroupRuntime> = {}): GroupRuntime {
  return {
    name: 'svc-a',
    host: 'a.example.com',
    enabled: true,
    envs: [
      { name: 'test', label: '测试', target: '192.168.170.88' },
      { name: 'sandbox', label: '沙箱', target: '10.9.31.195' },
      { name: 'local', label: '本地', target: '127.0.0.1:8080' }
    ],
    extraRules: [],
    currentEnv: 'test',
    currentMachineId: 'stable',
    localPort: 8080,
    ...overrides
  }
}

describe('generateGroupRules', () => {
  it('stable 机器不需要 reqHeaders', () => {
    const group = makeGroup({ currentMachineId: 'stable', currentEnv: 'test' })
    expect(generateGroupRules(group)).toBe('192.168.170.88 a.example.com')
  })

  it('空 machineId 等同 stable，不加 reqHeaders', () => {
    const group = makeGroup({ currentMachineId: '', currentEnv: 'test' })
    expect(generateGroupRules(group)).toBe('192.168.170.88 a.example.com')
  })

  it('local 环境不加 reqHeaders', () => {
    const group = makeGroup({ currentEnv: 'local', currentMachineId: 'jacobzy' })
    expect(generateGroupRules(group)).toBe('127.0.0.1:8080 a.example.com')
  })

  it('指定机器时注入 Global-Route-Tag header', () => {
    const group = makeGroup({ currentMachineId: 'jacobzy', currentEnv: 'test' })
    expect(generateGroupRules(group)).toBe('192.168.170.88 a.example.com reqHeaders://{"Global-Route-Tag":"jacobzy"}')
  })

  it('sandbox 环境 + 指定机器也注入 header', () => {
    const group = makeGroup({ currentMachineId: 'lutong', currentEnv: 'sandbox' })
    expect(generateGroupRules(group)).toBe('10.9.31.195 a.example.com reqHeaders://{"Global-Route-Tag":"lutong"}')
  })

  it('附加额外规则', () => {
    const group = makeGroup({
      currentMachineId: 'stable',
      currentEnv: 'test',
      extraRules: [
        { id: '1', type: 'resHeaders', value: '{"X-Custom":"val"}' },
        { id: '2', type: 'includeFilter', value: 'm:GET' }
      ]
    })
    expect(generateGroupRules(group)).toBe(
      '192.168.170.88 a.example.com resHeaders://{"X-Custom":"val"} includeFilter://m:GET'
    )
  })

  it('附加额外规则 + 指定机器', () => {
    const group = makeGroup({
      currentMachineId: 'jacobzy',
      currentEnv: 'test',
      extraRules: [{ id: '1', type: 'statusCode', value: '302' }]
    })
    expect(generateGroupRules(group)).toBe(
      '192.168.170.88 a.example.com reqHeaders://{"Global-Route-Tag":"jacobzy"} statusCode://302'
    )
  })

  it('当前环境不在 envs 列表中时返回占位文本', () => {
    const group = makeGroup({ currentEnv: undefined })
    expect(generateGroupRules(group)).toBe('（暂无规则）')
  })
})

describe('generateAllRules', () => {
  it('多个组的规则用换行分隔', () => {
    const groups = [
      makeGroup({ name: 'a', host: 'a.com', currentEnv: 'test' }),
      makeGroup({ name: 'b', host: 'b.com', currentEnv: 'sandbox' })
    ]
    const result = generateAllRules(groups)
    const lines = result.split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toBe('192.168.170.88 a.com')
    expect(lines[1]).toBe('10.9.31.195 b.com')
  })

  it('空数组返回空字符串', () => {
    expect(generateAllRules([])).toBe('')
  })
})
