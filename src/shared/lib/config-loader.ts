import type { AppConfig } from '../types'

import { invoke } from '@tauri-apps/api/core'

/** 加载配置文件，不存在时由 Rust 端自动创建默认配置 */
export async function loadConfig(): Promise<AppConfig> {
  const content = await invoke<string>('load_config_file')
  return JSON.parse(content) as AppConfig
}

/** 获取配置文件路径（供 UI 显示） */
export async function getConfigPath(): Promise<string> {
  return invoke<string>('get_config_file_path')
}
