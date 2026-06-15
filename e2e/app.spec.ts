import { expect, test } from './fixtures'

const TEST_CONFIG = {
  version: 1,
  environments: {
    test: { label: '测试', target: '10.0.0.1:8080' },
    sandbox: { label: '沙箱', target: '10.0.0.2:8080' },
    local: { label: '本地', target: '127.0.0.1:{port}' },
  },
  groups: {
    'service-a': {
      title: '服务A',
      description: '服务A描述',
      matchers: ['service-a.example.com/api'],
      enabledEnvs: ['test', 'sandbox', 'local'],
    },
    'service-b': {
      title: '服务B',
      description: '服务B描述',
      matchers: ['service-b.example.com/api', 'service-b.example.com/v2'],
      enabledEnvs: ['test', 'sandbox', 'local'],
    },
  },
}

// ========== 视觉回归 ==========

test.describe('视觉回归', () => {
  test('默认配置页面截图', async ({ loadApp }) => {
    const page = await loadApp({ config: TEST_CONFIG })
    await expect(page).toHaveScreenshot('default-page.png', {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
    })
  })

  test('首次启动（无配置）页面截图', async ({ loadApp }) => {
    const page = await loadApp({ config: null })
    await expect(page).toHaveScreenshot('first-run.png', {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
    })
  })

  test('展开卡片后页面截图', async ({ loadApp }) => {
    const page = await loadApp({ config: TEST_CONFIG })
    await page.locator('.collapse').first().locator('input[type="checkbox"]').click()
    await expect(page).toHaveScreenshot('expanded-card.png', {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
    })
  })
})

// ========== 基础渲染 ==========

test.describe('基础渲染', () => {
  test('首次启动自动创建默认配置', async ({ loadApp }) => {
    const page = await loadApp({ config: null })
    await expect(page.locator('.collapse-title', { hasText: '示例服务' })).toBeVisible()
    await expect(page.locator('.navbar')).toContainText('whistle 已连接')
  })

  test('渲染所有业务组卡片', async ({ loadApp }) => {
    const page = await loadApp({ config: TEST_CONFIG })
    await expect(page.locator('.collapse-title', { hasText: '服务A' })).toBeVisible()
    await expect(page.locator('.collapse-title', { hasText: '服务B' })).toBeVisible()
    const cards = page.locator('.collapse')
    await expect(cards).toHaveCount(2)
  })

  test('whistle 未连接时显示警告', async ({ loadApp }) => {
    const page = await loadApp({ config: TEST_CONFIG, whistleConnected: false })
    await expect(page.locator('.navbar')).toContainText('whistle 未连接')
    await expect(page.locator('.alert-warning')).toContainText('无法连接 whistle 服务')
  })
})

// ========== 环境切换 ==========

test.describe('环境切换', () => {
  test('切换到沙箱环境', async ({ loadApp }) => {
    const page = await loadApp({ config: TEST_CONFIG })
    const firstCard = page.locator('.collapse').first()

    await firstCard.locator('input[type="checkbox"]').click()

    await expect(firstCard.locator('.badge').last()).toContainText('测试')
    await firstCard.getByRole('tab', { name: '沙箱' }).click()
    await expect(firstCard.locator('.badge').last()).toContainText('沙箱')
  })

  test('切换到本地环境显示端口输入框', async ({ loadApp }) => {
    const page = await loadApp({ config: TEST_CONFIG })
    const firstCard = page.locator('.collapse').first()
    await firstCard.locator('input[type="checkbox"]').click()

    await firstCard.getByRole('tab', { name: '本地' }).click()

    await expect(firstCard.locator('input[type="number"]')).toBeVisible()
  })

  test('切换环境后同步状态变为「有变更」', async ({ loadApp }) => {
    const page = await loadApp({ config: TEST_CONFIG })
    const firstCard = page.locator('.collapse').first()
    await firstCard.locator('input[type="checkbox"]').click()

    await firstCard.getByRole('tab', { name: '沙箱' }).click()

    await expect(page.locator('.navbar')).toContainText('有变更')
  })
})

// ========== 机器管理 ==========

test.describe('机器管理', () => {
  test('添加自定义机器（RouteTag）', async ({ loadApp }) => {
    const page = await loadApp({ config: TEST_CONFIG })
    const firstCard = page.locator('.collapse').first()
    await firstCard.locator('input[type="checkbox"]').click()

    const input = firstCard.locator('input[placeholder="RouteTag"]')
    await input.fill('jacobzy')
    await input.press('Enter')

    await expect(firstCard.getByRole('button', { name: /jacobzy/ })).toBeVisible()
  })

  test('选择机器后显示对应 RouteTag', async ({ loadApp }) => {
    const page = await loadApp({ config: TEST_CONFIG })
    const firstCard = page.locator('.collapse').first()
    await firstCard.locator('input[type="checkbox"]').click()

    const input = firstCard.locator('input[placeholder="RouteTag"]')
    await input.fill('lutong')
    await input.press('Enter')

    await firstCard.getByRole('button', { name: /lutong/ }).click()

    await expect(firstCard.locator('.collapse-title')).toContainText('lutong')
  })

  test('删除自定义机器', async ({ loadApp }) => {
    const page = await loadApp({ config: TEST_CONFIG })
    const firstCard = page.locator('.collapse').first()
    await firstCard.locator('input[type="checkbox"]').click()

    const input = firstCard.locator('input[placeholder="RouteTag"]')
    await input.fill('tempdev')
    await input.press('Enter')

    const machineBtn = firstCard.getByRole('button', { name: /tempdev/ })
    await expect(machineBtn).toBeVisible()

    await machineBtn.locator('[data-remove]').click()

    await expect(machineBtn).toHaveCount(0)
  })
})

// ========== 规则同步 ==========

test.describe('规则同步', () => {
  test('点击同步后状态变为「已同步」', async ({ loadApp }) => {
    const page = await loadApp({ config: TEST_CONFIG })

    const firstCard = page.locator('.collapse').first()
    await firstCard.locator('input[type="checkbox"]').click()
    await firstCard.getByRole('tab', { name: '沙箱' }).click()
    await expect(page.locator('.navbar')).toContainText('有变更')

    await page.getByRole('button', { name: '同步规则' }).click()

    await expect(page.locator('.navbar')).toContainText('已同步')
  })
})

// ========== 批量编辑 ==========

test.describe('批量编辑', () => {
  test('全选并批量应用沙箱环境', async ({ loadApp }) => {
    const page = await loadApp({ config: TEST_CONFIG })

    await page.getByRole('button', { name: '批量编辑' }).click()

    const dialog = page.locator('dialog.modal')
    await expect(dialog).toBeVisible()

    await dialog.getByRole('button', { name: '全选' }).click()
    await dialog.getByRole('button', { name: '沙箱' }).click()
    await dialog.getByRole('button', { name: /确认应用/ }).click()

    await expect(dialog).not.toBeVisible()

    const cards = page.locator('.collapse')
    const count = await cards.count()
    for (let i = 0; i < count; i++) {
      await expect(cards.nth(i).locator('.badge').last()).toContainText('沙箱')
    }
  })

  test('规则预览正确生成', async ({ loadApp }) => {
    const page = await loadApp({ config: TEST_CONFIG })

    await page.getByRole('button', { name: '批量编辑' }).click()
    const dialog = page.locator('dialog.modal')

    await dialog.getByRole('button', { name: '全选' }).click()

    const preview = dialog.locator('.mockup-code pre code')
    await expect(preview).toContainText('service-a.example.com/api')
    await expect(preview).toContainText('service-b.example.com/api')
  })
})
