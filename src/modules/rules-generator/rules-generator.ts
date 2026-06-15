import type { GroupRuntime } from '../../shared/types'

/**
 * 第一层：规则产出层
 * 格式：target host [reqHeaders://headers] [extraRuleType://value]...
 * local 和 stable 不添加 reqHeaders
 * tag 和环境完全解耦：tag 直接用 machineId，不根据环境修改
 */

function needsHeaders(machineId: string, env: string): boolean {
  if (env === 'local')
    return false
  if (machineId === 'stable' || machineId === '')
    return false
  return true
}

function buildRuleLine(group: GroupRuntime): string {
  const env = group.envs.find(e => e.name === group.currentEnv)
  if (!env)
    return ''

  let line = `${env.target} ${group.host}`

  if (needsHeaders(group.currentMachineId, group.currentEnv)) {
    const headersJson = JSON.stringify({ 'Global-Route-Tag': group.currentMachineId })
    line += ` reqHeaders://${headersJson}`
  }

  // 附加额外规则
  for (const rule of group.extraRules) {
    line += ` ${rule.type}://${rule.value}`
  }

  return line
}

/** 生成单个业务组的规则 */
export function generateGroupRules(group: GroupRuntime): string {
  const line = buildRuleLine(group)
  return line || '（暂无规则）'
}

/** 生成所有业务组的完整规则 */
export function generateAllRules(groups: GroupRuntime[]): string {
  return groups
    .map(g => buildRuleLine(g))
    .filter(Boolean)
    .join('\n')
}
