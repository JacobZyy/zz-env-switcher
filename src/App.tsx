import type { AppConfig, EnvName, ExtraRule, Layer2Action, Layer2State } from './shared/types'

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import BatchEditDialog from './modules/env-groups/BatchEditDialog'
import GroupCard from './modules/env-groups/GroupCard'
import RuleGroupDialog from './modules/env-groups/RuleGroupDialog'
import RulesManagerDialog from './modules/env-groups/RulesManagerDialog'
import { generateAllRules } from './modules/rules-generator/rules-generator'
import { WhistleApiAdapter } from './modules/whistle-adapter/whistle-api-adapter'
import { addMachine, getMachines, removeMachine } from './shared/api/custom-machines'
import Header from './shared/components/Header'
import { buildRuntimeData } from './shared/lib/config-gather'
import { getConfigPath, loadConfig, saveConfig } from './shared/lib/config-loader'
import { createLayer1Store } from './stores/layer1-store'

// ===== Whistle adapter =====

const whistle = new WhistleApiAdapter()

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
  syncStatus: { isSynced: true, ruleTarget: 'env-switcher', lastSyncAt: undefined },
  isWriting: false,
}

// ===== Layer 1: Rule production UI =====

const useLayer1Store = createLayer1Store()

export default function App() {
  const [layer2State, dispatchL2] = useReducer(layer2Reducer, initialLayer2State)
  const [machines, setMachines] = useState(() => getMachines())
  const [batchDialogOpen, setBatchDialogOpen] = useState(false)
  const [rulesManagerOpen, setRulesManagerOpen] = useState(false)
  const [ruleGroupDialogOpen, setRuleGroupDialogOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dim')
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [configPath, setConfigPath] = useState('')
  const [configError, setConfigError] = useState<string | null>(null)
  const [whistleConnected, setWhistleConnected] = useState<boolean | null>(null)

  const isFirstRender = useRef(true)

  // Load config from local file on mount
  useEffect(() => {
    loadConfig()
      .then((c) => {
        setConfig(c)
        setConfigError(null)
      })
      .catch((e: unknown) => {
        setConfigError(typeof e === 'string' ? e : e instanceof Error ? e.message : String(e))
      })
    getConfigPath()
      .then(setConfigPath)
      .catch(() => {})
  }, [])

  // Check whistle connection on mount
  useEffect(() => {
    whistle.checkConnection().then(({ connected }) => {
      setWhistleConnected(connected)
    })
  }, [])

  // Apply theme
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
    addExtraRule,
    removeExtraRule,
    setExtraRules,
  } = useLayer1Store()

  const refreshMachines = useCallback(() => setMachines(getMachines()), [])

  const handleAddMachine = useCallback(
    (name: string, ip: string) => {
      addMachine(name, ip)
      refreshMachines()
    },
    [refreshMachines],
  )

  const handleRemoveMachine = useCallback(
    (ip: string) => {
      removeMachine(ip)
      refreshMachines()
    },
    [refreshMachines],
  )

  const runtimeData = config ? buildRuntimeData(config, selections) : null
  const allRules = runtimeData ? generateAllRules(runtimeData.groups) : ''

  // ── Auto-sync: debounced write to whistle whenever rules change ──
  const syncToWhistle = useCallback(async (rules: string) => {
    dispatchL2({ type: 'SET_WRITING', isWriting: true })
    dispatchL2({ type: 'CLEAR_ERROR' })
    try {
      const result = await whistle.writeRules(rules)
      if (result.success) {
        setWhistleConnected(true)
        dispatchL2({
          type: 'SET_SYNC_STATUS',
          status: {
            isSynced: true,
            ruleTarget: 'env-switcher',
            lastSyncAt: new Date().toISOString(),
          },
        })
      }
      else {
        dispatchL2({ type: 'SET_ERROR', error: result.error ?? '同步失败' })
      }
    }
    catch (e) {
      setWhistleConnected(false)
      dispatchL2({ type: 'SET_ERROR', error: e instanceof Error ? e.message : '未知错误' })
    }
    finally {
      dispatchL2({ type: 'SET_WRITING', isWriting: false })
    }
  }, [])

  useEffect(() => {
    if (!allRules)
      return
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    const timer = setTimeout(() => {
      syncToWhistle(allRules)
    }, 500)
    return () => clearTimeout(timer)
  }, [allRules, syncToWhistle])

  // ── Selection handlers (no manual MARK_PENDING — auto-sync handles it) ──

  const handleSwitchEnv = useCallback(
    (groupName: string, envName: string) => {
      switchEnv(groupName, envName as EnvName)
    },
    [switchEnv],
  )

  const handleSelectMachine = useCallback(
    (groupName: string, machineId: string) => {
      selectMachine(groupName, machineId)
    },
    [selectMachine],
  )

  const handleUpdatePort = useCallback(
    (groupName: string, port: number) => {
      updatePort(groupName, port)
    },
    [updatePort],
  )

  const handleAddExtraRule = useCallback(
    (groupName: string, type: string, value: string) => {
      const rule: ExtraRule = {
        id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        type,
        value,
      }
      addExtraRule(groupName, rule)
    },
    [addExtraRule],
  )

  const handleRemoveExtraRule = useCallback(
    (groupName: string, ruleId: string) => {
      removeExtraRule(groupName, ruleId)
    },
    [removeExtraRule],
  )

  const handleBatchApply = useCallback(
    (selectedGroupNames: string[], machineId: string, envName: string, extraRules?: ExtraRule[]) => {
      for (const name of selectedGroupNames) {
        selectMachine(name, machineId)
        switchEnv(name, envName as EnvName)
        if (extraRules) {
          setExtraRules(name, extraRules)
        }
      }
    },
    [selectMachine, switchEnv, setExtraRules],
  )

  const handleSaveConfig = useCallback((newConfig: AppConfig) => {
    setConfig(newConfig)
    saveConfig(newConfig).catch(() => {})
  }, [])

  const machineIps = useMemo(() => new Set(machines.map(m => m.ip)), [machines])

  // Loading state
  if (configError) {
    return (
      <div className="hero bg-base-200 min-h-screen">
        <div className="hero-content text-center">
          <div className="max-w-md">
            <h1 className="text-error text-2xl font-bold">配置加载失败</h1>
            <p className="py-4 text-sm opacity-70">{configError}</p>
            <p className="text-xs opacity-50">
              请检查配置文件：
              {configPath || '~/.config/zz-env-switcher/config.json'}
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (!runtimeData) {
    return (
      <div className="hero bg-base-200 min-h-screen">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    )
  }

  const showSearch = runtimeData.groups.length > 5
  const filteredGroups = searchQuery.trim()
    ? runtimeData.groups.filter(
        g =>
          g.host.toLowerCase().includes(searchQuery.toLowerCase())
          || g.title?.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : runtimeData.groups

  return (
    <div className="bg-base-200 mx-auto min-h-screen max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
      <Header
        syncStatus={layer2State.syncStatus}
        onOpenBatchEdit={() => setBatchDialogOpen(true)}
        onOpenRulesManager={() => setRulesManagerOpen(true)}
        onOpenRuleGroups={() => setRuleGroupDialogOpen(true)}
        groupCount={runtimeData.groups.length}
        theme={theme}
        onThemeChange={setTheme}
        whistleConnected={whistleConnected}
        isWriting={layer2State.isWriting}
      />

      {layer2State.lastError && (
        <div className="alert alert-error mt-3">
          <span>{layer2State.lastError}</span>
          <button className="btn btn-ghost btn-xs" onClick={() => dispatchL2({ type: 'CLEAR_ERROR' })}>
            ✕
          </button>
        </div>
      )}

      {whistleConnected === false && (
        <div className="alert alert-warning mt-3">
          <span>无法连接 whistle 服务，请确认 whistle 已启动</span>
        </div>
      )}

      {showSearch && (
        <div className="mt-4">
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="搜索 host 或标题…"
            className="input input-sm input-bordered focus:border-primary w-full focus:ring-0 focus:outline-none"
          />
        </div>
      )}

      <div className="mt-4 space-y-3">
        {filteredGroups.length > 0
          ? (
              filteredGroups.map(group => (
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
                  onAddExtraRule={(type, value) => handleAddExtraRule(group.name, type, value)}
                  onRemoveExtraRule={ruleId => handleRemoveExtraRule(group.name, ruleId)}
                />
              ))
            )
          : (
              <p className="text-base-content/40 py-8 text-center text-sm">无匹配结果</p>
            )}
      </div>

      <BatchEditDialog
        open={batchDialogOpen}
        onClose={() => setBatchDialogOpen(false)}
        groups={runtimeData.groups}
        machines={machines}
        ruleGroups={config?.ruleGroups}
        onApply={handleBatchApply}
        onAddMachine={handleAddMachine}
        onRemoveMachine={handleRemoveMachine}
        savedMachineIps={machineIps}
      />

      {config && (
        <RulesManagerDialog
          open={rulesManagerOpen}
          onClose={() => setRulesManagerOpen(false)}
          config={config}
          onSave={handleSaveConfig}
        />
      )}

      {config && (
        <RuleGroupDialog
          open={ruleGroupDialogOpen}
          onClose={() => setRuleGroupDialogOpen(false)}
          config={config}
          onSave={handleSaveConfig}
        />
      )}
    </div>
  )
}
