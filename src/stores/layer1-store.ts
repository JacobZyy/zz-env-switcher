import type { SelectionState } from '../shared/types'
import { create } from 'zustand'

interface Layer1State {
  expandedGroups: Set<string>
  selections: SelectionState
}

interface Layer1Actions {
  toggleGroup: (groupName: string) => void
  expandGroup: (groupName: string) => void
  collapseGroup: (groupName: string) => void
  switchEnv: (groupName: string, envName: string) => void
  selectMachine: (groupName: string, machineId: string) => void
  updatePort: (groupName: string, port: number) => void
  reset: () => void
}

export type Layer1Store = Layer1State & Layer1Actions

function createInitialState(
  initialSelections: Record<string, { env: string, machineId: string, localPort?: number }>,
): Layer1State {
  return {
    expandedGroups: new Set(Object.keys(initialSelections)),
    selections: initialSelections,
  }
}

export function createLayer1Store(
  initialSelections: Record<string, { env: string, machineId: string, localPort?: number }>,
) {
  return create<Layer1Store>((set) => {
    const initial = createInitialState(initialSelections)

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
          const next: SelectionState = { ...state.selections }
          const current = next[groupName] ?? { env: envName, machineId: '' }
          next[groupName] = { ...current, env: envName }
          return { selections: next }
        }),

      selectMachine: (groupName, machineId) =>
        set((state) => {
          const next: SelectionState = { ...state.selections }
          const current = next[groupName] ?? { env: 'test', machineId }
          next[groupName] = { ...current, machineId }
          return { selections: next }
        }),

      updatePort: (groupName, port) =>
        set((state) => {
          const next: SelectionState = { ...state.selections }
          const current = next[groupName] ?? { env: 'local', machineId: '' }
          next[groupName] = { ...current, localPort: port }
          return { selections: next }
        }),

      reset: () => set(createInitialState(initialSelections)),
    }
  })
}
