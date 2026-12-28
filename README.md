# telegrab

抓取 [telegra.ph](https://telegra.ph) 页面图片并归档为 CBZ 的自托管图集管理系统。monorepo 单仓管理：

- **server/** —— Rust 后端：页面解析、图片下载、CBZ 归档（含 ComicInfo.xml，兼容 Komga）、标签与任务队列、GraphQL + REST + OPDS API
- **web/** —— React 前端（纯 CSR SPA）：图集画廊、虚拟化阅读器、搜索、标签管理、任务中心（WebSocket 实时）

## 目录结构

```
telegrab/
├── server/        # 后端 Rust workspace（crates/、configuration/ 等）
├── web/           # 前端 React SPA（Vite + Relay）
├── docs/
│   ├── plans/     # 功能规划 & 迁移计划
│   ├── ref/       # 参考资料（ComicInfo 样例、参考脚本）
│   └── web/       # 前端历史文档（SSR 时期，已归档）
├── scripts/       # 数据库/环境初始化脚本
├── contrib/       # 部署配置（Caddyfile、systemd unit/socket）
└── data/          # 运行时数据（不入库）
```

## 快速开始

前置：Rust stable（见 `server/rust-toolchain.toml`）、Node ≥ 20 与 pnpm 12、PostgreSQL。

```bash
# 1. 初始化数据库（创建用户/库并执行迁移）
./scripts/init_db.sh

# 2. 启动后端（默认监听 127.0.0.1:9000 / :9001 与 UDS）
cd server && cargo run --bin telegrab

# 3. 启动前端开发服务器（5173；/graphql、/resource 代理到本地 9000）
cd web && pnpm install && pnpm relay && pnpm dev
```

配置位于 `server/configuration/`（`base.yaml` + `APP_ENVIRONMENT` 选择的 `local.yaml`/`production.yaml`），可用 `APP_` 前缀、`__` 分隔的环境变量覆盖（如 `APP_DATABASE__HOST`）。

## 构建与部署

```bash
cd server && cargo build --release   # 后端二进制
cd web && pnpm build                 # 前端静态产物（web/dist）
```

部署形态：Caddy 托管 `web/dist`（SPA fallback）+ 反向代理 API 到后端 socket；systemd unit/socket 与 Caddyfile 见 `contrib/`，说明见 [contrib/README.md](./contrib/README.md)。

## 文档

- 功能规划：[docs/plans/feature-plan.md](./docs/plans/feature-plan.md)
- 迁移计划（monorepo 合仓记录）：[docs/plans/migration-plan.md](./docs/plans/migration-plan.md)
- 后端说明：[server/README.md](./server/README.md)（含 `telegrabber` CLI）
- 前端开发约定：[web/agent.md](./web/agent.md)

## License

见 [LICENSE](./LICENSE)。

> AI生成

配置项、环境变量、缓存与生产部署说明见 [docs/configuration.md](docs/configuration.md)。
