# 基础设施改进需求

> **实施状态（2026-12-28）**：本文档为非 DFE 基础设施改进清单，以下 1–9 节保留实施前分析；大部分已落地：
>
> - ✅ 迁移集中到 `server/migrations/`、album 迁移、备份脚本 `scripts/backup_db.sh` + systemd timer + deb 打包、迁移测试
> - ✅ systemd `Type=notify`、`READY=1`、集中 watchdog 心跳、panic 日志清理（详见 `server/README.md`、`contrib/README.md`）
> - ✅ 健康检查 `/api/health/live`、`/api/health/ready`（DB + 可选 cache 状态）
> - ✅ 配置文档 `docs/configuration.md`（cache/worker/auth/logger/部署/备份）
> - ✅ 生产默认 JSON 日志（`server/configuration/production.yaml`）、request_id span 保留
> - ✅ CI `cargo-audit`
> - ✅ 可选缓存层（Garnet/Redis RESP，fail-open，详见 `dfe-cache-plan.md`）
> - ✅ model/fx/domain feature gate 与 `telegrabber` 依赖裁剪
>
> 未完成/非阻塞：domain/flows/fx 细粒度错误类型完全统一、缓存命中指标与日志采样、日志级别热调整、进一步编译性能优化。
>
> 本文档列出 telegrab 项目的非 DFE 架构类基础设施改进需求。
> 与 DFE 改造基本正交，但“迁移管理”是 crate 重命名/DB 迁移的前置条件；其余项可独立规划、独立执行。
> 每项标注优先级和预估工作量。配套：`dfe-cache-plan.md`（可选缓存层）。

## 1. 数据库迁移管理

### 1.1 问题（已按代码核对）

- 迁移文件当前位于 `server/crates/telegrab-db/migrations/`；应用内 `telegrab/src/state.rs` 使用 `sqlx::migrate!("../telegrab-db/migrations")`，crate 重命名为 `telegrab-fx` / `telegrab-api` 后该相对路径会断裂。
- 迁移路径不统一：
  - 应用内使用 `sqlx::migrate!("../telegrab-db/migrations")`；
  - `scripts/init_db.sh` 在 `server/` 下执行 `sqlx migrate run`，sqlx CLI 默认查找 `./migrations`，而 `server/migrations/` 当前不存在（实际目录在 crate 内），脚本路径与宏路径不一致。
- 现有迁移文件名已符合 `YYYYMMDDHHMMSS_<snake_case>.sql` 规则（如 `20251225150803_create_doc_table.sql`），**不存在“命名格式与 DFE 不一致”的问题**；需要修的是目录位置/路径和 album 迁移内容。
- album 命名迁移（`doc` → `album`）需要新增迁移文件；文档旧版只写 `ALTER TABLE doc RENAME TO album` 且把列改名写在注释里，实际执行必须包含 `pic.doc_id`/`cbz.doc_id` 列重命名。

### 1.2 改进

1. **迁移文件集中到 workspace 的 `server/migrations/`**：所有 crate 通过 `sqlx::migrate!` 或 CLI 引用，与 crate 名解耦。
2. **统一迁移路径**：
   - 应用内（`telegrab-api`/`telegrab-fx`）使用 `sqlx::migrate!("../../migrations")`（相对 crate 根目录，即 `server/crates/<crate>` → `server/migrations`）；
   - `scripts/init_db.sh` 在 `server/` 下执行 `sqlx migrate run` 直接命中 `server/migrations/`；
   - 更新测试 helper 使用 `sqlx::migrate!("../../migrations")`（不要使用不存在的 `001_init.sql`）。
3. **新增 album 命名迁移**：`20261228000000_rename_doc_to_album.sql`，内容至少包括：
   ```sql
   ALTER TABLE doc RENAME TO album;
   ALTER TABLE pic RENAME COLUMN doc_id TO album_id;
   ALTER TABLE cbz RENAME COLUMN doc_id TO album_id;
   -- 可选：约束/索引/序列改名
   ALTER TABLE pic RENAME CONSTRAINT pic_doc_id_fkey TO pic_album_id_fkey;
   ALTER TABLE cbz RENAME CONSTRAINT cbz_doc_id_fkey TO cbz_album_id_fkey;
   ALTER SEQUENCE doc_id_seq RENAME TO album_id_seq;
   ```
   并同步更新所有原生 SQL 中的 `doc`/`doc_id` 引用；`task.task_type` jsonb 的历史 variant 兼容单独处理（建议 TaskType 变体暂不与表改名绑定）。
4. **备份与回滚（生产必须补上备份机制）**：
   - 生产迁移前做 `pg_dump`/快照并验证恢复；
   - 为 album 迁移准备反向 rename 回滚 SQL，或明确回滚策略为从备份恢复；
   - 迁移失败时 fail-fast，不要把“迁移失败继续启动”作为默认行为。
   - **常态化备份方案（当前生产无备份机制，需要补上）**：
     - 提供 `scripts/backup_db.sh`：`pg_dump -Fc` 生成带时间戳的 dump（默认 `/var/backups/telegrab/`，可配置），按保留策略清理旧备份（如保留 14 天/至少 7 份）；
     - 提供 systemd `telegrab-backup.service` + `telegrab-backup.timer` 每日执行（随机延迟/失败日志到 journald），deb 打包时安装到 `/usr/lib/telegrab/` 与 `/usr/lib/systemd/system/`；
     - 生产使用 `telegrab` 用户或专用备份角色连接，避免把数据库密码写进命令行（可用 `PGPASSFILE` 权限 600 或 `.pgpass`）；
     - 建议至少把备份同步到另一块盘/另一台机器（三二一备份原则）；每季度做一次恢复演练，迁移前强制手动备份并校验 dump 可恢复；
     - 备份失败需要可观测（journald 日志/可接入健康检查或告警），不能静默失败。
5. **迁移测试**：在 `dfe-test-plan.md` §2.5 增加真实 PG 迁移测试（旧 schema→新 schema 数据完整性、外键/列名验证）。
6. **部署顺序**：单实例维护窗口（停 worker/服务 → 备份 → 迁移 → 启动新版本）；`auto_migrate` 生产默认建议设为 `false`，由部署步骤显式执行迁移（与 worker 文档 §5.6 一致）。

### 1.3 优先级

**高** — DFE crate 重命名和 album 迁移前必须完成；估工作量：中（原说“小”低估了备份/回滚/测试/数据兼容）。

---

## 2. 进程崩溃可观测性

### 2.1 问题（现状已核对）

生产环境出现“服务莫名其妙停了，journalctl 看不到有效日志”的问题。现有事实：
- `telemetry::install_panic_hook` 已在 `main` 最早期安装，panic 时用 `eprintln!` + `Backtrace::force_capture()` 写 stderr，并尝试 `tracing::error!`（tracing 未初始化时是 no-op）；`main.rs` 已对配置/状态构建/退出路径记录原因。
- release profile 确实配置 `panic = "abort"`；panic 会终止整个进程，`systemd Restart=on-failure` 在 RestartSec=5 后重启。
- `contrib/telegrab.service` 确实缺少 `Type=notify`/`NotifyAccess`、`RUST_BACKTRACE=1`、`WatchdogSec`、`StartLimit*` 等；`telegrab.socket` 使用 socket 激活。
- **真实盲区**：
  1. **panic 之前的初始化阶段**：在 `install_panic_hook()` 之前发生 panic 无日志（目前 `main` 第一行就安装，风险很低）；在 `telemetry::init` 之前（如配置解析失败）`tracing` 不可用，但 `main` 已用 `eprintln!` 打配置错误；`AppState::build` 失败发生在 tracing 初始化之后，已记录 `exit.reason`。
  2. **OOM Killer / SIGKILL 不是 Rust panic**：panic hook 不会触发；journald 可能只有 `killed`/`status=9`，需要查看内核日志。
  3. **systemd 配置不足**：没有 watchdog/启动崩溃循环限制/backtrace 环境；且 socket 激活下引入 `Type=notify` 需正确处理 `READY=1`。
  4. **worker 中 `unwrap`/`expect`/`panic!`** 在 `panic=abort` 下仍会杀进程（详见 `worker-improvements.md` §4.11）。

### 2.2 排查命令（立即执行）

```bash
# 1. 查看应用日志中的 PANIC 记录
journalctl -u telegrab --since "7 days ago" | grep -i "panic\|PANIC"

# 2. 查看进程退出原因（killed / abort / signal）
journalctl -u telegrab --since "7 days ago" | grep -i "exited\|killed\|signal\|abort"

# 3. 查看内核日志（OOM Killer 检测）
journalctl -k --since "7 days ago" | grep -i "oom\|out of memory\|killed process"

# 4. 查看完整服务日志（最后一次启动到退出）
journalctl -u telegrab --since "last boot" | tail -100

# 5. 检查 systemd 是否因超时杀进程
journalctl -u telegrab | grep -i "timeout\|watchdog"
```

### 2.3 改进

#### 2.3.1 systemd service 增强（配置，立即可做）

```ini
# contrib/telegrab.service（修正：StartLimit* 在 [Unit]；notify 协议需要 Type/NotifyAccess + READY=1）
[Unit]
Description=Telegrab Service
After=postgresql.service telegrab.socket
Wants=postgresql.service
# 限制重启频率，防止崩溃循环（属于 [Unit]，不是 [Service]）
StartLimitIntervalSec=300
StartLimitBurst=5

[Service]
Type=notify
NotifyAccess=main
ExecStart=/usr/bin/telegrab
WorkingDirectory=/var/lib/telegrab
Environment=APP_ENVIRONMENT=production
Environment=TELEGRAB_CONFIG_DIR=/etc/telegrab/configuration
# 确保 panic 时输出 backtrace
Environment=RUST_BACKTRACE=1
Environment=RUST_LOG=telegrab=info,tower_http=info,sqlx::query=info
User=telegrab
Group=telegrab
Restart=on-failure
RestartSec=5
StandardOutput=journal
StandardError=journal
# 进程卡死检测（60 秒无心跳则重启）
WatchdogSec=60
# 优雅关闭超时
TimeoutStopSec=30

[Install]
WantedBy=multi-user.target
```

**实现要求**：
- 当前 `contrib/telegrab.socket` 为 socket 激活，启用 `Type=notify` 后必须在监听器就绪（bind/accept 准备完成）后调用 `sd_notify` 发送 `READY=1`，否则 systemd 启动会超时；需在 systemd 环境用 `systemd-analyze verify` 和实际启停验证 socket 激活路径。
- 若不想引入 notify 启动握手，至少需确认所用 systemd 版本的 `WatchdogSec`/`NotifyAccess` 支持方式；不要只加 `WatchdogSec=60` 而不配置通知协议。
- `sd_notify` 的 Cargo 包名是 **`sd-notify`**（库名 `sd_notify`），仅 Unix 引入：
  ```toml
  [target.'cfg(unix)'.dependencies]
  sd-notify = "0.4"
  ```
- 心跳调用建议用 `sd_notify::notify(false, &["WATCHDOG=1"])`（`notify(false, ...)` 只发状态字符串，避免重复 `READY=1`）；启动就绪时单独 `notify(true, &["READY=1"])`。

#### 2.3.2 Worker panic 处理（代码改动）

`panic = "abort"` 与 `catch_unwind` 冲突（`catch_unwind` 只在 `panic = "unwind"` 下有效）。推荐：
- **保持 `panic = "abort"`**，审查 worker 及其依赖路径中的所有 `unwrap`/`expect`/`panic!`/`unreachable!`，改为 `Result` 返回或安全默认值；
- 特别处理 `worker.rs` 的 `save_dir.to_str().unwrap()`、`file_name().unwrap()`，`watcher.rs` 的 `file_name().unwrap()`，`queue.rs` 的 `task_store.get(...).unwrap()`，`telegrab-db/task.rs` 的 `status_from_str` 的 `unreachable!`（见 worker 文档 §4.11/§6.1）；
- 有界 panic 无法隔离时，靠 systemd 重启 + 完整 panic 日志定位；不要声称 `ActiveTaskGuard` 能在 abort 时执行（当前它只能覆盖 unwind 场景，`panic=abort` 进程直接退出，靠 startup `reset_processing` 恢复）。

#### 2.3.3 心跳机制（集中管理，避免重复）

只在 `telegrab-api` 的 `main.rs` / runtime 中维护一个心跳任务（不要在 infra 和 worker 文档各起一个）：

```rust
// telegrab-api/src/main.rs（示意）
// 监听器就绪后：sd_notify::notify(true, &["READY=1"])
tokio::spawn(async move {
    let mut interval = tokio::time::interval(std::time::Duration::from_secs(30));
    loop {
        interval.tick().await;
        // 可聚合队列/worker 健康度作为 STATUS=，但 WATCHDOG=1 只由一个任务发送
        if let Err(e) = sd_notify::notify(false, &["WATCHDOG=1"]) {
            tracing::warn!("failed to send watchdog ping: {}", e);
        }
    }
});
```

- 心跳应反映 tokio runtime 仍在正常调度；不要把 worker 活跃任务数作为另一个独立心跳源（见 worker 文档 §3.7 修正为通过共享状态上报，不单独发 WATCHDOG）。
- 若不使用 systemd notify，`notify` 在无 `NOTIFY_SOCKET` 环境应记录 debug/忽略错误，不影响本地开发。

#### 2.3.4 journald 日志保留策略

`/etc/systemd/journald.conf.d/telegrab.conf` 中的 `[Journal]` 配置是全局 journald 配置（影响所有服务），谨慎设置：

```ini
[Journal]
MaxRetentionSec=30day
SystemMaxUse=500M
SystemMaxFileSize=100M
```

#### 2.3.5 启动失败日志增强

当前 `main.rs` 已对 `AppState::build` 失败记录 `exit.reason`，可进一步增强 `AppState::build` 内部（如 DB 连接）提供可操作错误上下文（注意 tracing 字段语法为 `tracing::error!(exit.reason = %e, ...)` 的字符串/显示字段写法，当前代码已有类似用法）。确保数据库连接失败错误包含检查 `DATABASE_URL`、PostgreSQL 状态等提示，同时不泄漏密码。

### 2.4 优先级

**高** — 生产环境已出现问题，需立即排查并实施；估工作量：中。

---

## 3. 错误处理统一

### 3.1 问题（按当前代码修正）

- `telegrab`（未来 `telegrab-api`）crate 用 `thiserror` 定义 `Error` 枚举；`telegrab-core`、`telegrab-task` 也使用 `thiserror`；**只有 `telegrabber` CLI 使用 `anyhow`**（`telegrabber/src/main.rs`）。旧文档“core/task 用 anyhow”是事实错误。
- `errors.rs` 确实依赖 `colored` 并在 `WithBacktrace` 的 `IntoResponse` 分支使用 `println!` + 彩色输出——Web 服务不应依赖终端颜色/println。
- `Error` 枚举混合 HTTP 状态码映射与底层 IO/SQL/Reqwest 错误；`Error::bt()` 用 `Backtrace::capture()`（未设置 `RUST_BACKTRACE` 时可能为 Disabled，不是自动 release 捕获）。
- `Error` 中 `WithBacktrace` 变体携带 backtrace，但日志/响应映射需统一。

### 3.2 改进

1. **统一为 `thiserror`**：workspace 服务端全部使用 `thiserror`；`anyhow` 仅保留在 `telegrabber` CLI（或整个 workspace 仅 CLI dev 使用），移除不必要的错误包装。
2. **移除 `colored` 依赖**：`errors.rs` 彩色输出改为 `tracing` 结构化日志；`WithBacktrace` 的 `println!` 改为 `tracing::error!`。
3. **拆分错误类型（与 DFE 分层对齐）**：
   - `DomainError`（`telegrab-domain`）— 业务规则违反（无 I/O 错误）
   - `FxError`（`telegrab-fx`）— 数据库/IO/网络/缓存底层错误（可保留 `#[from] sqlx::Error` 等）
   - `FlowError`（`telegrab-flows`）— `Domain(DomainError)` / `Fx(FxError)`
   - `ApiError`（`telegrab-api`）— HTTP/GraphQL 响应映射（含 4xx/5xx、GraphQL extensions code）
4. **缓存错误不传播到业务**：`fx/cache` 返回 `CacheError`，api/worker 在缓存读写失败时记录限频日志并回退数据库，不把缓存错误变成业务失败（详见 `dfe-cache-plan.md`）。
5. **保留 backtrace 仅用于日志/调试**：`RUST_BACKTRACE=1` 在 systemd 配置中启用；响应体不要输出内部错误细节。

### 3.3 优先级

**中** — 与 DFE 改造同步处理；先修 `colored`/`println!` 和错误边界，再做细粒度 enum 拆分；估工作量：中。

---

## 4. 健康检查增强

### 4.1 问题（已核对）

- 当前 `/api/health` 返回静态 `"OK"`，不检查数据库连通性（`controller/health_check.rs`）。
- 无 readiness/liveness 区分；systemd socket 激活/重启时无法判断服务是否真正可处理请求。
- 可选缓存（Garnet/Redis）启用后，健康状态需区分必需组件（DB）与可选组件（cache），不能因缓存故障让服务被重启。

### 4.2 改进

1. **readiness probe**：`/api/health/ready` 检查数据库连接池（`SELECT 1`）；DB 不 ready 返回 503。若缓存启用且已连接，可报告 `cache: ok/degraded` 信息，但**不因缓存不可用返回 503**。
2. **liveness probe**：`/api/health/live` 始终返回 200（只要进程能响应，systemd/watchdog 判活由心跳负责）。
3. **保留 `/api/health`**：兼容现有调用方，返回综合状态（DB 状态 + 可选 cache 状态/是否启用 + 版本）。
4. 注意路由挂在 `startup::app` 下，需注册 `/api/health/ready`、`/api/health/live`，并确保中间件不会因 request_id/认证阻塞探针；OPDS/资源路由现状不变。

```rust
// 示意：readiness
async fn ready(State(state): State<AppState>) -> Result<Json<HealthStatus>, ApiError> {
    sqlx::query("SELECT 1").execute(&state.db_pool).await?;
    let cache = state.cache.status().await; // Disabled / Connected / Degraded
    Ok(Json(HealthStatus { db: "ready", cache }))
}
```

### 4.3 优先级

**低** — 当前 systemd 部署不需要容器编排探针，但为运维/未来容器化预留；估工作量：小。

---

## 5. 编译性能优化

### 5.1 问题（按当前代码与未来 crate 布局修正）

- 当前 6 crate workspace（model/db/core/task/telegrab/telegrabber），依赖树包含 async-graphql、sqlx、reqwest、scraper、zip、quick-xml；拆分后将是 domain/model/fx/flows/api/task/telegrabber 更多 crate。
- `telegrab`（未来 `telegrab-api`）同时包含 lib + bin；`telegrab-task` 目前**不依赖 GraphQL**（它依赖 core/db/model），旧文档“给 telegrab-task 关闭 api 的 default feature”前提不成立——拆分后需重新检查依赖图，确保 task 不依赖 api crate。
- `telegrabber` CLI 依赖 core/model，不依赖 GraphQL；若未来 core 拆分为 domain/fx/flows，CLI 应只依赖 domain/fx/flows，不依赖 api。
- dev profile 当前 `opt-level = 0` + `debug = 2`（已核对 `server/Cargo.toml`）。
- `mimalloc` 只被 `telegrab` 二进制使用，不是所有 crate 都需要；按需保留。

### 5.2 改进

1. **依赖边界/feature flag（在 crate 拆分后执行）**：
   - `telegrab-api` 提供 GraphQL + OPDS + REST 入口；
   - `telegrab-task` 只依赖 model/domain/fx/flows，不依赖 `telegrab-api`；
   - `telegrabber` 只依赖 model/domain/fx/flows（按需）；
   - 若保留可选缓存，可在 `telegrab-fx` 提供 `cache` feature（默认开或按部署需求），关闭时仅保留 Noop 实现减少 redis 依赖；不要为 GraphQL 引入不必要的跨 crate feature 泄漏。
2. **dev profile 优化**：
   ```toml
   [profile.dev]
   opt-level = 1
   debug = 0            # 如需调试可本地覆盖为 2；CI 可保持 0 提升编译速度
   incremental = true
   ```
3. **workspace 依赖审查**：检查未使用/重复依赖；`cargo tree` 检查 domain 不引入 async-graphql/sqlx/reqwest/redis 等基础设施依赖。

### 5.3 优先级

**中** — 不阻塞 DFE 改造，在 crate 拆分完成后独立评估；估工作量：中。

---

## 6. 配置文档化

### 6.1 问题

- YAML 配置（`base.yaml` + `local.yaml` / `production.yaml`）功能完整，但环境变量覆盖规则（`APP_` 前缀、`__` 分隔）仅代码注释提及，缺公开文档。
- 无配置 schema 文档；新增配置项（如 `cache.*`、worker 并发/超时、超时阈值）需要明确类型/默认值/是否可选。
- `worker.count: 0` 实际由 `configuration.rs::deserialize_worker_count` 解释为“自动使用 CPU 核数”，文档应明确，避免误认为不启动 worker。
- `database.auto_migrate` 在 `base.yaml` 为 `true`，生产建议 `false`（由部署显式迁移），但 migration 失败需 fail-fast。
- 配置中可能有敏感信息（DB 密码、admin token、cache URL 密码），文档需提醒不要提交/打印到日志。

### 6.2 改进

1. **配置 schema 文档**：`docs/configuration.md`，列出所有配置项、类型、默认值、环境变量覆盖示例（含新增 `cache`、`worker`、`logger`、`auth`）。
2. **配置校验**：启动时校验关键配置（`max_connections > 0`、`pic_dir`/`cbz_dir` 可写、`cache.url` 为空或合法 redis URL、超时 > 0），错误信息可操作且不泄漏密码。
3. **迁移失败处理**：`auto_migrate` 失败时 fail-fast（退出非零并记录原因）；生产默认改为显式迁移流程。
4. **cache 配置示例**（详见 `dfe-cache-plan.md`）：
   ```yaml
   cache:
     url: ""                 # 空则禁用；如 redis://127.0.0.1:6379（Garnet RESP 兼容）
     key_prefix: "telegrab"
     connect_timeout_ms: 500
     op_timeout_ms: 200
     default_ttl_secs: 300
     reconnect_interval_secs: 60
   ```

### 6.3 优先级

**低/中** — 文档与校验类改进；估工作量：小到中。

---

## 7. 依赖安全审计

### 7.1 问题

- CI 无 `cargo audit` 步骤，不检测已知漏洞依赖。
- CI 无 `cargo outdated` 提醒步骤。
- workspace 依赖版本用兼容范围（如 `"1"`），无定期升级机制；新增缓存依赖（`redis`/`sd-notify` 等）也需纳入审计。

### 7.2 改进

1. **CI 新增 `cargo audit` step**（需先安装工具，否则 GitHub runner 默认没有）：
   ```yaml
   - name: Install cargo-audit
     run: cargo install cargo-audit --locked   # 或使用成熟 action/cached binary
   - name: Security audit
     run: cargo audit --manifest-path server/Cargo.toml
   ```
   建议使用社区 action（如 `rustsec/audit-check`）或预构建二进制缓存，避免每次 CI 编译安装耗时。
2. **CI 新增 `cargo outdated` 提醒**（非阻塞，但需正确安装工具并区分“工具缺失”和“有更新”）：
   ```yaml
   - name: Outdated check
     run: |
       command -v cargo-outdated >/dev/null || cargo install cargo-outdated --locked
       cargo outdated --manifest-path server/Cargo.toml --exit-code 0 || true
   ```
   说明：`cargo outdated` 默认在没有更新时可能返回 1/0 依版本；更推荐输出报告但不失败，且不要简单地 `|| true` 掩盖安装失败。
3. **定期升级**：每月检查一次依赖更新/安全公告；升级前跑完整测试与 `cargo deny`/`cargo audit`。

### 7.3 优先级

**中** — 安全相关，建议尽快纳入 CI；估工作量：小（含工具安装/缓存）。

---

## 8. 结构化日志

### 8.1 问题（修正旧文档事实）

- 日志格式支持 compact/pretty/json；分析时 `base.yaml` 与 `production.yaml` 未覆盖 `logger.format`，默认是 `pretty`。**已实施**：`server/configuration/production.yaml` 已设 `logger.format: json`。
- **request ID 已经注入 tracing span**：`telegrab/src/startup.rs::register_layer` 使用 `TraceLayer::make_span_with` 创建 `http-request` span 并从 request extension 读取 `TeleGrabRequestId`，`middleware/request_id.rs` 生成/校验 ID 并写入 response header；按 axum 层顺序 request_id middleware 位于 TraceLayer 外层，extension 在 span 创建前写入。旧文档“未注入 tracing span”判断错误。
  - 可改进点：当前使用 `error_span!`（所有请求以 ERROR 级别 span），可改为合理级别（如 `info`/`debug` 或按状态动态）并确保业务日志继承 request_id；返回体/错误响应可附带 request_id 便于排查。
- 无日志级别动态调整机制（可选）。
- 缓存层需要可观测字段（cache 开关/命中/降级/错误），避免静默性能退化。

### 8.2 改进

1. **生产环境默认 JSON 格式**：在 `production.yaml` 中设置 `logger.format: json`（当前默认 pretty；systemd journal 也可采集 JSON stdout），并验证 journald 下可读性。
2. **增强现有 request ID span**：复用已有 `http-request` span，把级别调整为合适（如 info/debug 或基于响应状态），在错误/慢请求日志中显式包含 `request_id`；确保 response header `x-request-id` 与日志一致。
3. **缓存日志与指标**：记录 cache backend 状态（enabled/disabled/degraded）、连接失败原因（限频）、命中/未命中（可选采样或统计日志），但不要输出缓存中的敏感数据或带密码 URL。
4. **日志级别热调整**：通过信号（如 `SIGUSR2`/`SIGHUP`）或运维接口动态调整级别；属于可选低优先级，注意不因网络接口暴露危险能力（如要做 GraphQL mutation 需 AdminAuth 且慎用）。

### 8.3 优先级

**低** — 当前单实例部署可先做 JSON 默认和 span 级别修正；热调整按需；估工作量：中。

---

## 9. 可选缓存层（Garnet/Redis RESP）

> 完整业务/数据结构/失效策略/降级设计见 **`dfe-cache-plan.md`**。此处仅列入基础设施改进总表。

### 9.1 概要

- 配置 `cache.url`（Garnet 兼容 RESP，使用 Rust `redis` crate 连接）；**为空或连接失败时自动禁用/降级为 NoopCache，不阻塞启动、不影响业务正确性**。
- 启动时（配置了 URL）尝试连接 + `PING` + 超时；失败记录 warn 并后台按间隔重连，成功后可动态启用；运行中连续错误触发熔断，回退数据库。
- 读路径由 **api 层**做 cache-aside（读缓存 → 未命中查 fx/db → 回填）；写路径由 **api/worker**在事务提交后失效缓存（版本号递增/删除 key）；flow/domain 完全不感知缓存。
- 缓存对象：Album 详情/列表/搜索/统计、标签列表/相关标签、OPDS feed（短 TTL）；**不缓存**任务队列状态、完整性实时文件校验、随机图集（或极短 TTL）。
- 健康检查将 cache 作为可选组件报告，不因 cache 故障使 readiness 失败；缓存是派生数据，可随时清空/Garnet 重启。

### 9.2 优先级

**中/可选** — DFE 基础稳定后接入；需要额外依赖 `redis`（RESP，兼容 Garnet）、配置项、缓存失效测试与故障降级验证；估工作量：中。

---

## 优先级总览

| # | 改进项 | 优先级 | 依赖 DFE | 预估工作量 |
|---|---|---|---|---|
| 1 | 数据库迁移管理（集中/完整 album SQL/备份回滚/迁移测试） | **高** | 是（crate 重命名与 DB 迁移前） | 中 |
| 2 | 进程崩溃可观测性（panic hook 已有，补 systemd/Watchdog/日志/排查） | **高** | 否 | 中 |
| 3 | 错误处理统一 | 中 | 同步处理 | 中 |
| 4 | 健康检查增强（含 cache 可选状态） | 低 | 否 | 小 |
| 5 | 编译性能优化（crate 拆分后检查依赖/feature） | 中 | 依赖 crate 拆分完成 | 中 |
| 6 | 配置文档化 + 校验（含 cache/worker.count） | 低/中 | 否 | 小-中 |
| 7 | 依赖安全审计（正确安装 cargo-audit/outdated） | 中 | 否 | 小 |
| 8 | 结构化日志（已有 request span，做 JSON 默认/增强） | 低 | 否 | 中 |
| 9 | 可选缓存层（Garnet/Redis，失败降级） | 中/可选 | 建议 DFE 之后 | 中 |

**建议执行顺序**：

```
1. 进程崩溃可观测性（生产问题，立即排查；先改 systemd/日志/超时，再做 unwrap 清理）
2. 数据库迁移管理（迁移目录集中 + 备份/回滚 + 迁移测试；album 迁移前必须完成）
3. DFE album 命名迁移 / crate 重组 / 逐流程迁移（按业务建模 §8）
4. 可选缓存层（Garnet/Redis 接入，失败自动降级，独立分支）
5. 错误处理统一（与 DFE 分层错误类型同步）
6. 依赖安全审计（尽快纳入 CI）
7. 编译性能优化（crate 拆分完成后）
8. 健康检查/配置文档/结构化日志（按需推进）
```
