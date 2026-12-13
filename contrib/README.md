# 部署说明

monorepo 的构建与托管方式（Caddy + systemd socket 激活）：

## 1. 构建

```bash
# 后端
cd server && cargo build --release
# 前端（静态产物）
cd web && pnpm install && pnpm relay && pnpm build
```

## 2. 部署布局

| 内容 | 位置 | 说明 |
|---|---|---|
| 后端二进制 | `/usr/local/bin/telegrab` | `telegrab.service` 的 `ExecStart` |
| 前端静态文件 | `/var/www/telegrab`（`web/dist`） | `Caddyfile` 的 `root`；SPA fallback `try_files {path} /index.html` |
| 后端配置 + 数据 | `/var/lib/telegrab` | `telegrab.service` 的 `WorkingDirectory`；放 `configuration/`、`data/pic`、`data/cbz` |

以 `APP_ENVIRONMENT=production` 运行；首次启动 `database.auto_migrate: true` 会自动执行迁移。

## 3. systemd 与 Caddy

- `telegrab.socket`：socket 激活（`/run/telegrab.socket`），`PartOf=telegrab.service`
- `telegrab.service`：backend 进程；`After/Requires` 中的 `garnet.service` 依赖待清理（代码无 Redis 引用，见 `docs/plans/feature-plan.md` P0）
- `Caddyfile`：静态托管前端；将 `/api/*`、`/graphql*`（含 WebSocket）、`/resource/*`、`/opds/*` 反代到后端 socket

## 4. 升级流程

```bash
# 发布新版本：重新构建 → 替换二进制与静态产物 → 重启
sudo systemctl restart telegrab.service
```

数据库迁移随启动自动执行；若关闭了 auto_migrate，改为手动 `sqlx migrate run`（在 `server/` 下、使用生产 DATABASE_URL）。

> AI生成
