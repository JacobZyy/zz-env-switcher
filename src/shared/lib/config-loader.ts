import type { AppConfig } from '../types'
import { homeDir } from '@tauri-apps/api/path'
import { exists, mkdir, readTextFile, writeTextFile } from '@tauri-apps/plugin-fs'

const CONFIG_DIR = '.config/zz-env-switcher'
const CONFIG_FILE = 'config.json'

const DEFAULT_CONFIG: AppConfig = {
  version: 1,
  environments: {
    test: { label: '测试', target: '10.0.0.1:8080' },
    sandbox: { label: '沙箱', target: '10.0.0.2:8080' },
    local: { label: '本地', target: '127.0.0.1:{port}' },
  },
  groups: {
    example: {
      title: '示例服务',
      description: '这是一个示例配置，请编辑 config.json',
      matchers: ['example.com'],
      enabledEnvs: ['test', 'sandbox', 'local'],
    },
  },
}

function resolveConfigDir(home: string): string {
  return `${home}/${CONFIG_DIR}`
}

function resolveConfigPath(home: string): string {
  return `${home}/${CONFIG_DIR}/${CONFIG_FILE}`
}

/** 加载配置文件，不存在时自动创建默认配置 */
export async function loadConfig(): Promise<AppConfig> {
  const home = await homeDir()
  const dir = resolveConfigDir(home)
  const path = resolveConfigPath(home)

  const dirExists = await exists(dir)
  if (!dirExists) {
    await mkdir(dir, { recursive: true })
  }

  const fileExists = await exists(path)
  if (!fileExists) {
    await writeTextFile(path, JSON.stringify(DEFAULT_CONFIG, null, 2))
    return DEFAULT_CONFIG
  }

  const content = await readTextFile(path)
  const config = JSON.parse(content) as AppConfig
  return config
}

/** 获取配置文件路径（供 UI 显示） */
export async function getConfigPath(): Promise<string> {
  const home = await homeDir()
  return resolveConfigPath(home)
}
