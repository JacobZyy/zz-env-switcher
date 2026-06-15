/* eslint-disable react/rules-of-hooks -- use() is Playwright fixture runner, not React hook */
import type { Page } from '@playwright/test'
import { test as base, expect } from '@playwright/test'

/** config.json 初始内容：null = 文件不存在（首次启动自动创建默认配置） */
type InitialConfig = Record<string, unknown> | string | null

interface LoadOptions {
  config?: InitialConfig
  whistleConnected?: boolean
  theme?: string
}

interface MockInitArgs {
  config: InitialConfig
  whistleConnected: boolean
}

/**
 * 注入 Tauri API mock。
 * config-loader 用 Rust 命令读配置，whistle adapter 用 Rust 命令发 HTTP。
 * 全部通过 invoke 拦截，无需 fetch mock。
 */
async function injectMocks(page: Page, args: MockInitArgs): Promise<void> {
  await page.addInitScript((opts: MockInitArgs) => {
    Object.assign(window, {
      __TAURI_INTERNALS__: {
        invoke: async (cmd: string, invokeArgs: any) => {
          // 配置加载
          if (cmd === 'load_config_file') {
            if (opts.config === null) {
              return JSON.stringify({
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
              })
            }
            return typeof opts.config === 'string' ? opts.config : JSON.stringify(opts.config)
          }
          if (cmd === 'get_config_file_path') {
            return '/home/testuser/.config/zz-env-switcher/config.json'
          }

          // whistle HTTP 代理（Rust 侧发起，绕过 CORS）
          if (cmd === 'whistle_request') {
            if (!opts.whistleConnected) {
              throw new Error('Failed to fetch')
            }
            const path = invokeArgs?.path ?? ''
            if (path.includes('/rules/list'))
              return JSON.stringify({ rules: [] })
            if (path.includes('/rules/add'))
              return JSON.stringify({ ec: 0, em: 'ok' })
            if (path.includes('/rules/delete'))
              return JSON.stringify({ ec: 0 })
            return JSON.stringify({})
          }

          return undefined
        },
        convertFileSrc: (path: string) => `asset://localhost/${encodeURIComponent(path)}`,
        transformCallback: (callback: (...a: any[]) => void) => {
          const id = `__cb_${Math.random().toString(36).slice(2)}`
          Object.assign(window, { [id]: callback })
          return id
        },
        unregisterCallback: (id: string) => {
          delete (window as any)[id]
        },
      },
    })
  }, args)
}

export const test = base.extend<{
  /** 以指定配置加载应用，返回 page */
  loadApp: (opts?: LoadOptions) => Promise<Page>
}>({
  loadApp: async ({ page }, use) => {
    const loadApp = async (opts: LoadOptions = {}) => {
      const { config = null, whistleConnected = true, theme } = opts

      await injectMocks(page, { config, whistleConnected })

      if (theme) {
        await page.addInitScript((t: string) => localStorage.setItem('theme', t), theme)
      }

      await page.goto('/')
      await expect(page.locator('.collapse').first()).toBeVisible({ timeout: 10_000 })
      return page
    }
    await use(loadApp)
  },
})

export { expect }
