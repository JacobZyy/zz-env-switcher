import type { EnvName, ExtraRule, SelectionState } from '../shared/types'

import { create } from 'zustand'
import { DEFAULT_LOCAL_PORT } from '../shared/types'

interface Layer1State {
  expandedGroups: Set<string>
  selections: SelectionState
}

interface Layer1Actions {
  toggleGroup: (groupName: string) => void
  expandGroup: (groupName: string) => void
  collapseGroup: (groupName: string) => void
  switchEnv: (groupName: string, envName: EnvName) => void
  selectMachine: (groupName: string, machineId: string) => void
  updatePort: (groupName: string, port: number) => void
  addExtraRule: (groupName: string, rule: ExtraRule) => void
  removeExtraRule: (groupName: string, ruleId: string) => void
  updateExtraRule: (groupName: string, ruleId: string, updates: Partial<ExtraRule>) => void
  setExtraRules: (groupName: string, rules: ExtraRule[]) => void
  reset: () => void
}

export type Layer1Store = Layer1State & Layer1Actions

function createInitialState(): Layer1State {
  return {
    expandedGroups: new Set(),
    selections: {},
  }
}

function ensureSelection(groupName: string, state: Layer1State): SelectionState {
  const next: SelectionState = { ...state.selections }
  if (!next[groupName]) {
    next[groupName] = { env: 'test', machineId: '', localPort: DEFAULT_LOCAL_PORT, extraRules: [] }
  }
  return next
}

export function createLayer1Store() {
  return create<Layer1Store>((set) => {
    const initial = createInitialState()

    return {
      ...initial,

      toggleGroup: groupName =>
        set((state) => {
          const next = new Set(state.expandedGroups)
          if (next.has(groupName)) {
            next.delete(groupName)
          }
          else {
            next.add(groupName)
          }
          return { expandedGroups: next }
        }),

      expandGroup: groupName =>
        set((state) => {
          const next = new Set(state.expandedGroups)
          next.add(groupName)
          return { expandedGroups: next }
        }),

      collapseGroup: groupName =>
        set((state) => {
          const next = new Set(state.expandedGroups)
          next.delete(groupName)
          return { expandedGroups: next }
        }),

      switchEnv: (groupName, envName) =>
        set((state) => {
          const next = ensureSelection(groupName, state)
          next[groupName] = { ...next[groupName], env: envName }
          return { selections: next }
        }),

      selectMachine: (groupName, machineId) =>
        set((state) => {
          const next = ensureSelection(groupName, state)
          next[groupName] = { ...next[groupName], machineId }
          return { selections: next }
        }),

      updatePort: (groupName, port) =>
        set((state) => {
          const next = ensureSelection(groupName, state)
          next[groupName] = { ...next[groupName], localPort: port }
          return { selections: next }
        }),

      addExtraRule: (groupName, rule) =>
        set((state) => {
          const next = ensureSelection(groupName, state)
          next[groupName] = {
            ...next[groupName],
            extraRules: [...next[groupName].extraRules, rule],
          }
          return { selections: next }
        }),

      removeExtraRule: (groupName, ruleId) =>
        set((state) => {
          const next = ensureSelection(groupName, state)
          next[groupName] = {
            ...next[groupName],
            extraRules: next[groupName].extraRules.filter(r => r.id !== ruleId),
          }
          return { selections: next }
        }),

      updateExtraRule: (groupName, ruleId, updates) =>
        set((state) => {
          const next = ensureSelection(groupName, state)
          next[groupName] = {
            ...next[groupName],
            extraRules: next[groupName].extraRules.map(r => (r.id === ruleId ? { ...r, ...updates } : r)),
          }
          return { selections: next }
        }),

      setExtraRules: (groupName, rules) =>
        set((state) => {
          const next = ensureSelection(groupName, state)
          next[groupName] = { ...next[groupName], extraRules: rules }
          return { selections: next }
        }),

      reset: () => set(createInitialState()),
    }
  })
}
