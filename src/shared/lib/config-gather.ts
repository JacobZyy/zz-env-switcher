import type { AppConfig, EnvironmentRuntime, GroupRuntime } from '../types'

/** 从插件服务端加载配置 */
export async function loadConfig(): Promise<AppConfig> {
  const res = await fetch('cgi-bin/config')
  if (!res.ok) throw new Error(`Failed to load config: ${res.status}`)
  return res.json()
}

/** 构建运行时数据 */
export function buildRuntimeData(
  config: AppConfig,
  selections: Record<string, { env: string, machineId: string, localPort?: number }>,
): { configPath: string, groups: GroupRuntime[] } {
  const groups: GroupRuntime[] = Object.entries(config.groups).map(([name, group]) => {
    const selection = selections[name]
    const currentEnv = selection?.env ?? group.enabledEnvs[0] ?? ''
    const currentMachineId = selection?.machineId ?? ''
    const localPort = selection?.localPort ?? 3000

    const envs: EnvironmentRuntime[] = group.enabledEnvs
      .map((envName) => {
        const envConfig = config.environments[envName]
        if (!envConfig)
          return null
        return {
          name: envName,
          label: envConfig.label,
          target:
            envName === 'local'
              ? envConfig.target.replace('{port}', String(localPort))
              : envConfig.target,
        }
      })
      .filter(Boolean) as EnvironmentRuntime[]

    return {
      name,
      title: group.title,
      description: group.description,
      matchers: group.matchers,
      envs,
      currentEnv,
      currentMachineId,
      localPort,
    }
  })

  return {
    configPath: '~/.config/zz-env-switcher/config.json',
    groups,
  }
}
