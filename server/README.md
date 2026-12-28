# telegrab

> 本目录是 monorepo 的后端工作区：所有 cargo / sqlx 命令在 `server/` 下执行；前端见 `../web/`，项目总览见根 README。

抓取 [telegra.ph](https://telegra.ph) 页面中的图片，下载并归档为 CBZ（Comic Book Zip）格式。

参考项目：[Telegraph-Image-Downloader](https://github.com/Artezon/Telegraph-Image-Downloader)

## 功能

- HTML 页面解析，提取标题、日期、图片链接
- 批量下载图片（临时文件 + 原子 rename）
- 归档为 CBZ 格式，内含 `ComicInfo.xml`，兼容 Komga
- 标签系统：标签管理、自动从标题提取作者/社团/原作等建议
- 文件系统监控：自动发现新增/删除的 CBZ 文件
- 持久化任务队列：Worker 并发上限、按类型优先级、服务端去重、指数退避重试、Dead 状态、任务超时
- GraphQL API（async-graphql）+ 静态资源 REST + OPDS v1/v2 feed
- 可选 Garnet/Redis（RESP）缓存，未配置或故障时 fail-open 降级
- 健康检查 `/api/health`、`/api/health/live`、`/api/health/ready`
- systemd `Type=notify` + watchdog 心跳、数据库备份 timer
- GraphQL schema 导出（`export-schema` 二进制）

## 项目结构

DFE 分层（`domain` / `flows` / `fx` / `api`）：

```
crates/
  telegrab-model/     实体、DTO、GraphQL 类型（feature: db / graphql）
  telegrab-domain/    纯业务规则（无 I/O/sqlx/graphql/reqwest/redis；tag_rules 可选）
  telegrab-fx/        外部交互层：db / fetch / archive / util / hash / cache / integrity / opds（feature gated）
  telegrab-flows/     只读流程编排与计划（不写库、不抓取/下载/打包、不写缓存、不入队）
  telegrab-api/       HTTP/GraphQL/OPDS 入口与编排；二进制 telegrab + export-schema
  telegrab-task/      任务队列、worker、持久化、watcher（api/worker 适配层）
  telegrabber/        独立 CLI，抓取单页面（仅启用 fx 的 fetch/archive/util，无 DB/GraphQL/cache 依赖）
migrations/           统一 SQLx 迁移目录
configuration/        base.yaml / local.yaml / production.yaml
```

## API 端点

业务 CRUD 已统一为 GraphQL（旧 REST CRUD 已移除）；REST 仅保留静态资源，OPDS 为独立 feed。

| 路径 | 说明 |
|------|------|
| `POST/GET /graphql` | GraphQL 端点（GET 返回 GraphiQL；mutation 在配置 `auth.admin_token` 时需 `X-Admin-Token`） |
| `GET /graphql/schema` | 导出 GraphQL SDL（`web/schema.graphql` 来源） |
| `WS /graphql/ws` | GraphQL subscription（任务事件 `events: TaskEvent!`） |
| `/resource/pic/*` | 图片静态资源 |
| `/resource/cbz/*` | CBZ 下载 |
| `GET /api/health` / `/api/health/live` | 存活检查（返回 `OK`） |
| `GET /api/health/ready` | readiness：检查 PostgreSQL，返回 `database` 与 `cache` 状态 |
| `/opds/v1/*` | OPDS 1.2 Atom XML feed（根导航/标签/全部/最近/搜索/封面/流式页） |
| `/opds/v2/*` | OPDS 2.0 JSON feed |

GraphQL schema 同步：

```bash
# 在仓库根目录
./scripts/sync-schema.sh            # 导出 web/schema.graphql
./scripts/sync-schema.sh --relay    # 导出并运行前端 pnpm relay
```

## 配置

配置文件位于 `configuration/`（打包部署在 `/etc/telegrab/configuration/`）。通过 `APP_ENVIRONMENT` 环境变量切换：

```bash
APP_ENVIRONMENT=local      # 加载 configuration/local.yaml
APP_ENVIRONMENT=production # 加载 configuration/production.yaml
```

支持 `APP_` 前缀、`__` 分隔的环境变量覆盖（如 `APP_DATABASE__HOST`、`APP_CACHE__URL`）。完整配置项、缓存策略、部署与备份说明见 [docs/configuration.md](../docs/configuration.md)。

关键配置项：

- `database.auto_migrate` — 启动时自动运行迁移（默认 `true`；生产可改为 `false` 手动 `sqlx migrate run`）
- `worker.count` — 后台 Worker 数量（`0` = 自动使用 CPU 核心数）
- `worker.concurrency.*` — 按任务类型的并发上限
- `cache.url` — 可选 Garnet/Redis URL（空则禁用）
- `auth.admin_token` — GraphQL mutation 管理令牌（空则关闭认证）
- `logger.format` — `compact | pretty | json`（`production.yaml` 默认 `json`）
- `pic_dir` / `cbz_dir` — 图片 / CBZ 存储目录

## 运行与测试

```bash
# 开发
cargo run --bin telegrab

# 生产构建
cargo build --release --bin telegrab

# 单元测试
cargo test --all-features

# 集成测试（需要 PostgreSQL；Garnet/Redis 可选，未设置时相关测试自动跳过）
export TELEGRAB_TEST_PG_URL=postgres://postgres:postgres@localhost:5432/postgres
export TELEGRAB_TEST_REDIS_URL=redis://127.0.0.1:6379   # 可选
cargo test --all-features -- --ignored

# 校验
cargo fmt --all -- --check
cargo clippy --all-targets --all-features --tests --benches -- -D warnings
```

## telegrabber — 独立命令行工具

不需要数据库，一键抓取单个 telegra.ph 页面，下载图片并打包为 CBZ。Cargo feature 已裁剪，不编译 DB/GraphQL/cache/hash 等依赖。

```bash
# 基本用法
telegrabber <url>

# 指定目录
telegrabber https://telegra.ph/some-page-01-01 --pic-dir ./pics --cbz-dir ./cbz
```

**与 telegrab 的区别：** telegrab 是带数据库、GraphQL API、任务队列的后台服务；telegrabber 是一次性命令行工具，适合快速抓取单个页面。

## 前置依赖

- Rust stable（见 `rust-toolchain.toml`）
- PostgreSQL（16 为 CI 测试版本）
- 可选：Garnet 或 Redis（RESP 协议，用于缓存）
