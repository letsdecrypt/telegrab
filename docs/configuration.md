# 配置参考

配置来源（按优先级从低到高）：

1. `server/configuration/base.yaml`（或打包后的 `/etc/telegrab/configuration/base.yaml`）
2. `server/configuration/<APP_ENVIRONMENT>.yaml`（`local` / `production`）
3. 环境变量：前缀 `APP_`，嵌套分隔符 `__`，例如 `APP_DATABASE__HOST`、`APP_CACHE__URL`

`APP_ENVIRONMENT` 默认 `local`；`TELEGRAB_CONFIG_DIR` 可覆盖配置目录（打包部署为 `/etc/telegrab/configuration`）。
注意：`server/.env` 仅供 `sqlx` CLI 使用，Rust 应用不会自动加载它；应用配置请用环境变量或 YAML。

## 应用与数据库

```yaml
application:
  listeners:
    - type: "tcp"
      address: "127.0.0.1:9000"
    - type: "uds"
      address: "/run/telegrab/telegrab.sock"
  base_url: "https://your-domain.example"
database:
  host: "localhost"          # 生产可为 /var/run/postgresql（Unix socket）
  port: 5432
  database_name: "telegrab"
  username: "telegrab"
  password: "CHANGE-ME"
  require_ssl: false
  auto_migrate: true         # 默认启动自动迁移；设 false 时改为手动 sqlx migrate run
  max_connections: 10
  min_connections: 2
pic_dir: "/var/lib/telegrab/data/pic"
cbz_dir: "/var/lib/telegrab/data/cbz"
auth:
  admin_token: ""            # 非空时所有 GraphQL mutation 需要 X-Admin-Token
```

## HTTP 客户端

```yaml
http_client:
  connect_timeout_secs: 30
  timeout_secs: 60
  max_connections: 100
  pool_enabled: true
  user_agent: "..."
```

## Worker 与任务队列

```yaml
worker:
  count: 0                   # 0 = 自动使用可用 CPU 核数
  max_completed_tasks: 100   # Completed 任务保留数量
  auto_cleanup_interval_secs: 60
  max_total_tasks: 1000
  concurrency:
    html_parse: 2
    html_parse_all: 1
    doc_download: 2          # 历史配置键名：对应 TaskType::DocDownload（GraphQL ALBUM_DOWNLOAD），暂保留以兼容 task JSON
    pic_download: 10
    cbz_archive: 1
    scan_dir: 1
    remove_cbz: 2
    fs_cbz_added: 2
    fs_cbz_removed: 2
```

- 任务失败会按可重试错误（网络/超时/5xx）做持久化指数退避重试，默认 `max_retries=3`；重试耗尽进入 `Dead`（GraphQL 暂时映射为 `FAILED`，前端阶段再暴露 `DEAD`）。
- 任务超时默认：`CbzArchive` 600s、`DocDownload` 300s、`HtmlParseAll` 600s、`ScanDir` 300s，其余 120s。
- 入队按 (TaskType, target id/path) 服务端去重；按类型优先级和并发上限调度。

## 缓存（可选 Garnet / Redis RESP）

默认 `url: ""` 表示禁用。配置后启动时尝试连接 + `PING`，失败自动降级为无缓存并在后台重试；运行时错误/超时也 fail-open，不影响业务请求。

```yaml
cache:
  url: ""                    # 例如 redis://127.0.0.1:6379（本地 Garnet 无密码）
  key_prefix: "telegrab"
  connect_timeout_ms: 500
  op_timeout_ms: 200
  default_ttl_secs: 300
  reconnect_interval_secs: 60
  schema_version: 1
```

推荐仅设置 URL：

```bash
export APP_CACHE__URL=redis://127.0.0.1:6379
# 若 Garnet 开启密码：redis://:PASSWORD@127.0.0.1:6379（特殊字符需 URL 编码）
```

缓存值按领域版本号失效（albums/tags/stats/opds），写操作提交后递增；不要用于唯一事实源。健康检查 `/api/health/ready` 返回 `database` 与 `cache` 状态，缓存故障不会使 readiness 失败。

## 日志

```yaml
logger:
  pretty_backtrace: true
  level: info
  format: json               # compact | pretty | json（生产建议 json）
```

## 生产部署与备份

- systemd 单元：`contrib/telegrab.service`（`Type=notify`，启动后发送 `READY=1`，每 30s 发送 `WATCHDOG=1`，`WatchdogSec=60`）
- 生产配置目录：`/etc/telegrab/configuration/`
- 每日数据库备份：`telegrab-backup.timer` → `scripts/backup_db.sh`
  - 复制 `contrib/backup.env.example` 为 `/etc/telegrab/backup.env`，填写 `DATABASE_URL`（权限 600）
  - 备份目录默认 `/var/backups/telegrab`，保留 14 天/14 份，可调 `BACKUP_DIR`、`BACKUP_RETENTION_DAYS`、`BACKUP_RETENTION_COUNT`
  - 建议把备份同步到另一块盘/另一台机器并定期恢复演练
- 健康检查：`/api/health` 与 `/api/health/live` 返回 `OK`；`/api/health/ready` 检查 PostgreSQL 并返回 JSON（`status`、`database`、`cache`，cache 状态为 `disabled` / `connected` / `degraded`），DB 不可用时返回 503，cache 故障不影响 readiness
