# telegrab-web

TeleGrab 的浏览器前端：**纯 CSR SPA**（2026-12-13 决策，SSR 设施已移除），提供图集画廊、虚拟化阅读器、搜索、标签管理、任务中心与管理页。

- 技术栈：React 19 · Relay 21 · TanStack Router · Vite 8 · `animal-island`（`@animal-island/react` / `react-icons` / `styles`）
- 路由：TanStack Router 文件路由 + Hash History（`/#/path`）；静态服务器只需托管 `/`
- 仓库位置：monorepo 下 `web/`，后端（Rust）在 `../server/`
- 项目总览与快速开始：见 [根 README](../README.md)
- 开发协同约定：见 [agent.md](./agent.md)
- 组件库验证与缺口：见 [docs/plans/animal-island-verification.md](../docs/plans/animal-island-verification.md)

## 开发

```bash
pnpm install --frozen-lockfile   # 安装依赖
pnpm relay                       # 编译 GraphQL 文档（首次必须）
pnpm dev                         # Vite 开发服务器；/graphql 与 /resource 代理到本地后端
pnpm build                       # 生产构建（relay validate + tsc + vite build）
pnpm preview                     # 本地预览构建产物
pnpm lint                        # ESLint（当前存在历史 lint 债务，尚未接入 CI）
```

开发代理默认指向 `http://127.0.0.1:9000`（本机后端），可用 `TELEGRAB_API` 环境变量覆盖：

```bash
TELEGRAB_API=http://192.168.1.10:9000 pnpm dev
```

## 部署与 schema

构建产物为纯静态文件（`dist/`），由 Caddy/Nginx 托管即可；Hash 路由无需服务端 SPA fallback（配置 `try_files {path} /index.html` 也安全）。

`schema.graphql` 是后端 GraphQL schema 的同步拷贝，勿手改。后端 schema 变更后在仓库根目录执行：

```bash
./scripts/sync-schema.sh --relay
```

该脚本通过 `server` 的 `export-schema` 二进制导出 `web/schema.graphql`，再运行 `pnpm relay` 重新生成 `__generated__`。
