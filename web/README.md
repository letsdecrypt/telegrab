# telegrab-web

TeleGrab 的浏览器前端：**纯 CSR SPA**（2026-12-13 决策，SSR 设施已移除），提供图集画廊、虚拟化阅读器、搜索、标签管理与任务中心。

- 技术栈：React 19 · Relay 21 · TanStack Router · Tailwind CSS v4 + shadcn/ui · Vite
- 仓库位置：monorepo 下 `web/`，后端（Rust）在 `../server/`
- 项目总览与快速开始：见 [根 README](../README.md)
- 开发协同约定：见 [agent.md](./agent.md)

## 开发

```bash
pnpm install    # 安装依赖
pnpm relay      # 编译 GraphQL 文档（首次必须）
pnpm dev        # Vite 开发服务器；/graphql 与 /resource 代理到本地后端
pnpm build      # 生产构建（静态产物 dist/）
pnpm preview    # 本地预览构建产物
pnpm lint       # ESLint
```

开发代理默认指向 `http://127.0.0.1:9000`（本机后端），可用 `TELEGRAB_API` 环境变量覆盖：

```bash
TELEGRAB_API=http://192.168.1.10:9000 pnpm dev
```

## 部署

构建产物为纯静态文件（`dist/`），由 Caddy/Nginx 托管并配置 SPA fallback（`try_files {path} /index.html`），无需 Node 运行时进程。

`schema.graphql` 是后端 schema 的同步拷贝，由后端（M1 起提供 `--export-schema`）生成后同步到本目录，勿手改。

> AI生成
