import type { Layer2Action, Layer2State } from './shared/types'

import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'
import BatchEditDialog from './modules/env-groups/BatchEditDialog'
import GroupCard from './modules/env-groups/GroupCard'
import { generateAllRules } from './modules/rules-generator/rules-generator'
import { mockAdapter } from './modules/whistle-adapter/mock-adapter'
import Header from './shared/components/Header'
import { buildRuntimeData, loadConfig } from './shared/lib/mock-data'
import { addMachine, getMachines, removeMachine } from './shared/api/custom-machines'
import { createLayer1Store } from './stores/layer1-store'

// ===== Layer 2: Rule sync =====

function layer2Reducer(state: Layer2State, action: Layer2Action): Layer2State {
  switch (action.type) {
    case 'SET_SYNC_STATUS':
      return { ...state, syncStatus: action.status, lastError: undefined }
    case 'SET_WRITING':
      return { ...state, isWriting: action.isWriting }
    case 'SET_ERROR':
      return { ...state, lastError: action.error, isWriting: false }
    case 'CLEAR_ERROR':
      return { ...state, lastError: undefined }
    case 'MARK_PENDING':
      return { ...state, syncStatus: { ...state.syncStatus, isSynced: false } }
    default:
      return state
  }
}

const initialLayer2State: Layer2State = {
  syncStatus: { isSynced: true, ruleTarget: 'Default Rules', lastSyncAt: new Date().toISOString() },
  isWriting: false,
}

// ===== Layer 1: Rule production UI =====

const useLayer1Store = createLayer1Store({})

export default function App() {
  const [layer2State, dispatchL2] = useReducer(layer2Reducer, initialLayer2State)
  const [machines, setMachines] = useState(() => getMachines())
  const [batchDialogOpen, setBatchDialogOpen] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dim')
  const [config, setConfig] = useState(() => null as import('./shared/types').AppConfig | null)
  const [configError, setConfigError] = useState<string | null>(null)

  // Load config on mount
  useEffect(() => {
    loadConfig()
      .then(setConfig)
      .catch(e => setConfigError(e.message))
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('theme', theme)
  }, [theme])

  const {
    expandedGroups,
    selections,
    toggleGroup,
    switchEnv,
    selectMachine,
    updatePort,
  } = useLayer1Store()


  // Refresh machines list from localStorage
  const refreshMachines = useCallback(() => setMachines(getMachines()), [])

  const handleAddMachine = useCallback((name: string, ip: string) => {
    addMachine(name, ip)
    refreshMachines()
  }, [refreshMachines])

  const handleRemoveMachine = useCallback((ip: string) => {
    removeMachine(ip)
    refreshMachines()
  }, [refreshMachines])

  const runtimeData = config ? buildRuntimeData(config, selections) : null
  const allRules = runtimeData ? generateAllRules(runtimeData.groups) : ''

  const handleSwitchEnv = useCallback((groupName: string, envName: string) => {
    switchEnv(groupName, envName)
    dispatchL2({ type: 'MARK_PENDING' })
    mockAdapter.markPending()
  }, [switchEnv, dispatchL2])

  const handleSelectMachine = useCallback((groupName: string, machineId: string) => {
    selectMachine(groupName, machineId)
    dispatchL2({ type: 'MARK_PENDING' })
    mockAdapter.markPending()
  }, [selectMachine, dispatchL2])

  const handleUpdatePort = useCallback((groupName: string, port: number) => {
    updatePort(groupName, port)
    dispatchL2({ type: 'MARK_PENDING' })
    mockAdapter.markPending()
  }, [updatePort, dispatchL2])

  const handleBatchApply = useCallback(
    (selectedGroupNames: string[], machineId: string, envName: string) => {
      selectedGroupNames.forEach((groupName) => {
        selectMachine(groupName, machineId)
        switchEnv(groupName, envName)
      })
      dispatchL2({ type: 'MARK_PENDING' })
      mockAdapter.markPending()
    },
    [selectMachine, switchEnv, dispatchL2],
  )

  const handleSync = async () => {
    dispatchL2({ type: 'SET_WRITING', isWriting: true })
    dispatchL2({ type: 'CLEAR_ERROR' })
    try {
      const result = await mockAdapter.writeRules(allRules)
      if (result.success) {
        const status = await mockAdapter.getStatus()
        dispatchL2({ type: 'SET_SYNC_STATUS', status })
      }
      else {
        dispatchL2({ type: 'SET_ERROR', error: result.error ?? '同步失败' })
      }
    }
    catch (e) {
      dispatchL2({ type: 'SET_ERROR', error: e instanceof Error ? e.message : '未知错误' })
    }
    finally {
      dispatchL2({ type: 'SET_WRITING', isWriting: false })
    }
  }

  const machineIps = useMemo(() => new Set(machines.map(m => m.ip)), [machines])

  // Loading state
  if (configError) {
    return (
      <div className="min-h-screen bg-base-200 flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">❌</div>
          <h3 className="font-medium text-error">配置加载失败</h3>
          <p className="mt-1 text-sm text-base-content/50">{configError}</p>
          <p className="mt-2 text-xs text-base-content/40">请检查 public/config.json 是否存在</p>
        </div>
      </div>
    )
  }

  if (!runtimeData) {
    return (
      <div className="min-h-screen bg-base-200 flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">⏳</div>
          <h3 className="font-medium">加载中...</h3>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-base-200 mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
      <Header
        configPath={runtimeData.configPath}
        syncStatus={layer2State.syncStatus}
        onOpenBatchEdit={() => setBatchDialogOpen(true)}
        onSync={handleSync}
        groupCount={runtimeData.groups.length}
        theme={theme}
        onThemeChange={setTheme}
      />

      {runtimeData.groups.length === 0
        ? (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="text-4xl mb-4">📦</div>
              <h3 className="text-base font-medium">暂无配置</h3>
              <p className="mt-1 text-sm text-base-content/50">请在配置文件中定义业务组和环境</p>
            </div>
          )
        : (
            <div className="mt-4 space-y-2">
              {runtimeData.groups.map(group => (
                <GroupCard
                  key={group.name}
                  group={group}
                  machines={machines}
                  isExpanded={expandedGroups.has(group.name)}
                  onToggle={() => toggleGroup(group.name)}
                  onSwitchEnv={envName => handleSwitchEnv(group.name, envName)}
                  onSelectMachine={machineId => handleSelectMachine(group.name, machineId)}
                  onUpdatePort={port => handleUpdatePort(group.name, port)}
                  onAddMachine={handleAddMachine}
                  onRemoveMachine={handleRemoveMachine}
                />
              ))}
            </div>
          )}

      {layer2State.isWriting && <p className="mt-4 text-center text-sm text-base-content/40">同步中...</p>}
      {layer2State.lastError && <p className="mt-2 text-center text-sm text-error">错误: {layer2State.lastError}</p>}

      <BatchEditDialog
        open={batchDialogOpen}
        onClose={() => setBatchDialogOpen(false)}
        groups={runtimeData.groups}
        machines={machines}
        onApply={handleBatchApply}
        onAddMachine={handleAddMachine}
        onRemoveMachine={handleRemoveMachine}
        savedMachineIps={machineIps}
      />
    </div>
  )
}
