import type { StoreApi } from 'zustand'
import type { Layer1Store } from '../../src/stores/layer1-store'
import { beforeEach, describe, expect, it } from 'vitest'
import { createLayer1Store } from '../../src/stores/layer1-store'

describe('createLayer1Store', () => {
  let store: StoreApi<Layer1Store>

  beforeEach(() => {
    store = createLayer1Store({
      'svc-a': { env: 'test', machineId: 'stable' },
    })
  })

  it('初始状态包含传入的 selections', () => {
    const state = store.getState()
    expect(state.selections['svc-a']).toEqual({ env: 'test', machineId: 'stable' })
  })

  it('初始状态展开传入的组', () => {
    const state = store.getState()
    expect(state.expandedGroups.has('svc-a')).toBe(true)
  })

  describe('toggleGroup', () => {
    it('切换展开/收起', () => {
      store.getState().toggleGroup('svc-a')
      expect(store.getState().expandedGroups.has('svc-a')).toBe(false)
      store.getState().toggleGroup('svc-a')
      expect(store.getState().expandedGroups.has('svc-a')).toBe(true)
    })

    it('切换不存在的组会新增', () => {
      store.getState().toggleGroup('new-group')
      expect(store.getState().expandedGroups.has('new-group')).toBe(true)
    })
  })

  describe('expandGroup / collapseGroup', () => {
    it('expandGroup 展开指定组', () => {
      store.getState().collapseGroup('svc-a')
      store.getState().expandGroup('svc-a')
      expect(store.getState().expandedGroups.has('svc-a')).toBe(true)
    })

    it('collapseGroup 收起指定组', () => {
      store.getState().collapseGroup('svc-a')
      expect(store.getState().expandedGroups.has('svc-a')).toBe(false)
    })
  })

  describe('switchEnv', () => {
    it('切换已有组的环境', () => {
      store.getState().switchEnv('svc-a', 'sandbox')
      expect(store.getState().selections['svc-a'].env).toBe('sandbox')
      expect(store.getState().selections['svc-a'].machineId).toBe('stable')
    })

    it('切换不存在的组会创建新 selection', () => {
      store.getState().switchEnv('svc-new', 'local')
      expect(store.getState().selections['svc-new']).toEqual({ env: 'local', machineId: '' })
    })
  })

  describe('selectMachine', () => {
    it('切换已有组的机器', () => {
      store.getState().selectMachine('svc-a', 'jacobzy')
      expect(store.getState().selections['svc-a'].machineId).toBe('jacobzy')
      expect(store.getState().selections['svc-a'].env).toBe('test')
    })

    it('切换不存在的组会创建新 selection', () => {
      store.getState().selectMachine('svc-new', 'lutong')
      expect(store.getState().selections['svc-new']).toEqual({ env: 'test', machineId: 'lutong' })
    })
  })

  describe('updatePort', () => {
    it('更新 local 端口', () => {
      store.getState().updatePort('svc-a', 4000)
      expect(store.getState().selections['svc-a'].localPort).toBe(4000)
    })

    it('不存在的组会创建新 selection', () => {
      store.getState().updatePort('svc-new', 5173)
      expect(store.getState().selections['svc-new']).toEqual({ env: 'local', machineId: '', localPort: 5173 })
    })
  })

  describe('reset', () => {
    it('恢复到初始状态', () => {
      store.getState().switchEnv('svc-a', 'sandbox')
      store.getState().selectMachine('svc-a', 'jacobzy')
      store.getState().expandGroup('extra')

      store.getState().reset()

      const state = store.getState()
      expect(state.selections['svc-a'].env).toBe('test')
      expect(state.selections['svc-a'].machineId).toBe('stable')
      expect(state.expandedGroups.has('extra')).toBe(false)
    })
  })
})
