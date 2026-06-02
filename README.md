# zz-env-switcher

Whistle 规则环境快速切换工具。

## 功能

- **业务组管理**：展开/收起业务组卡片，查看当前环境
- **环境切换**：一键切换测试/沙箱/本地环境
- **机器选择**：支持手动添加自定义机器（RouteTag）
- **批量编辑**：同时修改多个业务组的环境和机器
- **规则同步**：一键将规则写入 Whistle

## 开发

```bash
pnpm install
pnpm dev
```

## 配置

配置文件位于 `public/config.json`，包含环境定义和业务组信息。

## 构建

```bash
pnpm build
```

## 技术栈

- React 19 + TypeScript
- Vite 8
- Tailwind CSS 4 + daisyUI
- Zustand（状态管理）
