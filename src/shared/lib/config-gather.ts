import type { AppConfig, EnvironmentRuntime, EnvName, GroupRuntime } from '../types'
import { DEFAULT_LOCAL_PORT, FIXED_ENVIRONMENTS as ENVS } from '../types'

/** 构建运行时数据 */
export function buildRuntimeData(
  config: AppConfig,
  selections: Record<string, { env: string, machineId: string, localPort?: number, extraRules?: any[] }>,
): { groups: GroupRuntime[] } {
  const groups: GroupRuntime[] = Object.entries(config.groups)
    .filter(([, group]) => group.enabled !== false)
    .map(([name, group]) => {
      const selection = selections[name]
      const currentEnv = (selection?.env ?? group.enabledEnvs[0] ?? 'test') as EnvName
      const currentMachineId = selection?.machineId ?? ''
      const localPort = selection?.localPort ?? DEFAULT_LOCAL_PORT
      const extraRules = selection?.extraRules ?? group.extraRules ?? []

      const envs: EnvironmentRuntime[] = group.enabledEnvs
        .map((envName) => {
          const envConfig = ENVS[envName as EnvName]
          if (!envConfig)
            return null
          return {
            name: envName as EnvName,
            label: envConfig.label,
            target: envName === 'local' ? envConfig.target.replace('{port}', String(localPort)) : envConfig.target,
          }
        })
        .filter((e): e is EnvironmentRuntime => e !== null)

      return {
        name,
        host: group.host,
        title: group.title,
        enabled: group.enabled !== false,
        envs,
        extraRules,
        currentEnv,
        currentMachineId,
        localPort,
      }
    })

  return { groups }
}
