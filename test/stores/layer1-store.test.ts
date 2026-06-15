import type { StoreApi } from 'zustand'
import type { Layer1Store } from '../../src/stores/layer1-store'

import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_LOCAL_PORT } from '../../src/shared/types'
import { createLayer1Store } from '../../src/stores/layer1-store'

describe('createLayer1Store', () => {
  let store: StoreApi<Layer1Store>

  beforeEach(() => {
    store = createLayer1Store()
  })

  it('初始状态为空', () => {
    const state = store.getState()
    expect(Object.keys(state.selections)).toHaveLength(0)
    expect(state.expandedGroups.size).toBe(0)
  })

  describe('toggleGroup', () => {
    it('切换展开/收起', () => {
      store.getState().toggleGroup('svc-a')
      expect(store.getState().expandedGroups.has('svc-a')).toBe(true)
      store.getState().toggleGroup('svc-a')
      expect(store.getState().expandedGroups.has('svc-a')).toBe(false)
    })
  })

  describe('expandGroup / collapseGroup', () => {
    it('expandGroup 展开指定组', () => {
      store.getState().collapseGroup('svc-a')
      store.getState().expandGroup('svc-a')
      expect(store.getState().expandedGroups.has('svc-a')).toBe(true)
    })

    it('collapseGroup 收起指定组', () => {
      store.getState().expandGroup('svc-a')
      store.getState().collapseGroup('svc-a')
      expect(store.getState().expandedGroups.has('svc-a')).toBe(false)
    })
  })

  describe('switchEnv', () => {
    it('切换组的环境会创建 selection', () => {
      store.getState().switchEnv('svc-a', 'sandbox')
      expect(store.getState().selections['svc-a'].env).toBe('sandbox')
    })

    it('保留已有的 machineId', () => {
      store.getState().selectMachine('svc-a', 'jacobzy')
      store.getState().switchEnv('svc-a', 'sandbox')
      expect(store.getState().selections['svc-a'].machineId).toBe('jacobzy')
      expect(store.getState().selections['svc-a'].env).toBe('sandbox')
    })
  })

  describe('selectMachine', () => {
    it('切换组的机器会创建 selection', () => {
      store.getState().selectMachine('svc-a', 'jacobzy')
      expect(store.getState().selections['svc-a'].machineId).toBe('jacobzy')
    })
  })

  describe('updatePort', () => {
    it('更新 local 端口', () => {
      store.getState().updatePort('svc-a', 4000)
      expect(store.getState().selections['svc-a'].localPort).toBe(4000)
    })

    it('不存在的组会创建新 selection，端口为传入值', () => {
      store.getState().updatePort('svc-new', 5173)
      expect(store.getState().selections['svc-new'].localPort).toBe(5173)
    })

    it('默认端口为 8080', () => {
      store.getState().switchEnv('svc-new', 'local')
      expect(store.getState().selections['svc-new'].localPort).toBe(DEFAULT_LOCAL_PORT)
    })
  })

  describe('extraRules', () => {
    it('addExtraRule 添加规则', () => {
      store.getState().addExtraRule('svc-a', { id: 'r1', type: 'resHeaders', value: '{"X":"1"}' })
      expect(store.getState().selections['svc-a'].extraRules).toHaveLength(1)
      expect(store.getState().selections['svc-a'].extraRules[0].type).toBe('resHeaders')
    })

    it('removeExtraRule 删除规则', () => {
      store.getState().addExtraRule('svc-a', { id: 'r1', type: 'resHeaders', value: '{}' })
      store.getState().addExtraRule('svc-a', { id: 'r2', type: 'statusCode', value: '302' })
      store.getState().removeExtraRule('svc-a', 'r1')
      expect(store.getState().selections['svc-a'].extraRules).toHaveLength(1)
      expect(store.getState().selections['svc-a'].extraRules[0].id).toBe('r2')
    })

    it('setExtraRules 批量设置', () => {
      store.getState().setExtraRules('svc-a', [{ id: 'r1', type: 'cache', value: '3600' }])
      expect(store.getState().selections['svc-a'].extraRules).toHaveLength(1)
    })
  })

  describe('reset', () => {
    it('恢复到空状态', () => {
      store.getState().switchEnv('svc-a', 'sandbox')
      store.getState().expandGroup('svc-a')

      store.getState().reset()

      const state = store.getState()
      expect(Object.keys(state.selections)).toHaveLength(0)
      expect(state.expandedGroups.size).toBe(0)
    })
  })
})
