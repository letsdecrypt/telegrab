# telegrab

抓取 [telegra.ph](https://telegra.ph) 页面图片并归档为 CBZ 的自托管图集管理系统。monorepo 单仓管理：

- **server/** —— Rust 后端（DFE 分层：`domain / flows / fx / api`）：页面解析、图片下载、CBZ 归档（含 ComicInfo.xml，兼容 Komga）、标签与任务队列、GraphQL + OPDS + 静态资源 API、可选 Garnet/Redis 缓存、systemd notify/watchdog、数据库备份
- **web/** —— React 前端（纯 CSR SPA，Hash 路由）：图集画廊、虚拟化阅读器、搜索、标签管理、任务中心（WebSocket 实时）；UI 基于自研 `animal-island` 组件库
- **client/** —— 桌面客户端实验（Rust + gpui-kit，远程消费后端 GraphQL/资源）

## 目录结构

```
telegrab/
├── server/        # 后端 Rust workspace（crates/、migrations/、configuration/）
├── web/           # 前端 React SPA（Vite + Relay + TanStack Router + animal-island）
├── client/        # 桌面客户端（实验）
├── docs/
│   ├── configuration.md  # 配置、缓存、部署与备份说明
│   ├── plans/            # 设计决策、DFE 方案、组件库验证等
│   ├── ref/              # 参考资料（ComicInfo 样例、参考脚本）
│   └── archive/          # 历史规划与 SSR 时期文档
├── scripts/       # 数据库/环境初始化、schema 同步、备份脚本
├── contrib/       # 部署配置（Caddyfile、systemd unit/socket、备份 timer）
├── debian/        # Debian 打包配置
├── packaging/     # 打包用配置文件
└── data/          # 运行时数据（不入库）
```

## 快速开始

前置：Rust stable（见 `server/rust-toolchain.toml`）、Node ≥ 20.19（或 ≥ 22.12；CI 使用 Node 26）与 pnpm 12、PostgreSQL、`sqlx-cli`（仅初始化/迁移脚本需要）。可选缓存使用 Garnet 或 Redis（RESP 协议）。

```bash
# 1. 首次初始化数据库（创建用户/库并执行迁移）
./scripts/init_db.sh

# 2. 启动后端（默认监听 127.0.0.1:9000 / :9001 与 UDS）
cd server && cargo run --bin telegrab

# 3. 启动前端开发服务器（5173；/graphql、/resource 代理到本地 9000）
cd web && pnpm install --frozen-lockfile && pnpm relay && pnpm dev
```

配置位于 `server/configuration/`（`base.yaml` + `APP_ENVIRONMENT` 选择的 `local.yaml`/`production.yaml`），可用 `APP_` 前缀、`__` 分隔的环境变量覆盖（如 `APP_DATABASE__HOST`、`APP_CACHE__URL`）。完整配置、缓存与生产部署说明见 [docs/configuration.md](./docs/configuration.md)。

## 构建与部署

```bash
cd server && cargo build --release --bin telegrab   # 后端二进制
cd web && pnpm install --frozen-lockfile && pnpm relay && pnpm build  # 前端静态产物（web/dist）
```

部署形态：Caddy 托管 `web/dist` + 反向代理 API 到后端 socket；systemd unit/socket、备份 timer 与 Caddyfile 见 `contrib/`，说明见 [contrib/README.md](./contrib/README.md)，推荐直接安装 deb 包。

## 文档

- 配置、缓存、部署与备份：[docs/configuration.md](./docs/configuration.md)
- 架构与设计决策：[docs/plans/design-decisions.md](./docs/plans/design-decisions.md)
- 前端组件库重写方案：[docs/plans/animal-island-ui-rewrite.md](./docs/plans/animal-island-ui-rewrite.md)
- 前端组件库验证记录与已知缺口：[docs/plans/animal-island-verification.md](./docs/plans/animal-island-verification.md)
- 后端说明与 `telegrabber` CLI：[server/README.md](./server/README.md)
- 前端开发约定：[web/agent.md](./web/agent.md)、[web/README.md](./web/README.md)
- 历史文档（归档）：[feature-plan.md](./docs/archive/plans/feature-plan.md)、[migration-plan.md](./docs/archive/plans/migration-plan.md)、[web/spec.md](./docs/archive/web/spec.md)

## License

见 [LICENSE](./LICENSE)。
