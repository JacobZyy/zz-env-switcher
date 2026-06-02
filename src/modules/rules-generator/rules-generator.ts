import type { GroupRuntime } from '../../shared/types'

/**
 * 第一层：规则产出层
 * 格式：target matcher [reqHeaders://headers]
 * local 和 stable 不添加 reqHeaders
 * tag 和环境完全解耦：tag 直接用 machineId，不根据环境修改
 */

function needsHeaders(machineId: string, env: string): boolean {
  // local 环境和稳定环境不需要 reqHeaders
  if (env === 'local')
    return false
  if (machineId === 'stable' || machineId === '')
    return false
  return true
}

function buildRuleLine(target: string, matcher: string, machineId: string, env: string): string {
  if (needsHeaders(machineId, env)) {
    const headersJson = JSON.stringify({ 'Global-Route-Tag': machineId })
    return `${target} ${matcher} reqHeaders://${headersJson}`
  }
  return `${target} ${matcher}`
}

/** 生成单个业务组的规则 */
export function generateGroupRules(group: GroupRuntime): string {
  const env = group.envs.find(e => e.name === group.currentEnv)
  if (!env)
    return '（暂无规则）'

  return group.matchers
    .map(m => buildRuleLine(env.target, m, group.currentMachineId, group.currentEnv))
    .join('\n')
}

/** 生成所有业务组的完整规则 */
export function generateAllRules(groups: GroupRuntime[]): string {
  return groups
    .map((group) => {
      const env = group.envs.find(e => e.name === group.currentEnv)
      if (!env)
        return ''

      return group.matchers
        .map(m => buildRuleLine(env.target, m, group.currentMachineId, group.currentEnv))
        .join('\n')
    })
    .filter(Boolean)
    .join('\n')
}
