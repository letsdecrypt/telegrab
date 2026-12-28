# 可选缓存层（Garnet / Redis RESP）设计

> **实施状态（2026-12-28）**：已实现于 `telegrab-fx/src/cache/`（`CacheClient`/`CacheSettings`），api/worker 读写失效、OPDS 短 TTL 缓存、健康检查 `cache` 字段与 ignored 集成测试（`telegrab-fx/tests/cache_garnet.rs`，需 `TELEGRAB_TEST_REDIS_URL`）均已落地。实际健康状态枚举为 `disabled / connected / degraded`（熔断属于内部状态，不在 `/api/health/ready` 暴露）；`/api/health` 与 `/api/health/live` 返回静态 `OK`，只有 `/api/health/ready` 返回 JSON 状态。
>
> 目标：在部署环境配置了 Garnet（RESP 兼容 Redis）地址时，启动阶段尝试接入；接入成功则启用缓存，失败/未配置则自动降级为无缓存（Noop），**不影响启动与业务正确性**。
> 缓存只是性能优化与可选能力，不是业务事实源；flow/domain 不感知缓存存在。

## 1. 配置与启动行为

### 1.1 配置（`server/configuration/base.yaml`）

```yaml
cache:
  # 空字符串表示禁用缓存；配置为 redis://host:6379（或带 ACL 的 URL）时尝试接入 Garnet
  url: ""
  key_prefix: "telegrab"
  connect_timeout_ms: 500
  op_timeout_ms: 200
  default_ttl_secs: 300
  # 启动接入失败/运行时熔断后，后台重连探测间隔
  reconnect_interval_secs: 60
  # 缓存条目结构版本，升级缓存格式时递增，避免反序列化旧结构
  schema_version: 1
```

- 支持环境变量覆盖：`APP_CACHE__URL=redis://127.0.0.1:6379`（现有 config 的 `APP_` 前缀 + `__` 分隔规则）。
- URL 建议通过部署环境变量或受保护的配置文件注入，不在日志/文档/仓库提交密码；日志中脱敏 URL（隐藏 userinfo/password）。
- Garnet 使用 Redis RESP 协议，Rust 侧采用 `redis` crate 的异步连接管理器（如 `redis::aio::ConnectionManager`，按 Cargo.lock 兼容版本选择）。

### 1.2 启动/降级状态机

```
配置为空 ──────────────────────────────► Disabled（NoopCache，零网络）
配置非空：
  ┌─ 尝试连接（connect_timeout_ms）→ PING（op_timeout_ms）
  │     ├─ 成功 → Enabled（RedisCache(Garnet)）
  │     └─ 失败 → Degraded（NoopCache）+ warn 日志
  │                 └─ 后台每 reconnect_interval_secs 重试连接/PING
  │                      ├─ 成功 → Enabled（动态切换，清空熔断状态）
  │                      └─ 失败 → 保持 Degraded
  └─ 运行期连续错误/超时 → 熔断（circuit open）暂停使用缓存，按间隔半开探测
```

- **启动不阻塞过久**：连接/PING 总超时 ≤ `connect_timeout_ms`（默认 500ms）；失败只记录 warn（含脱敏地址和错误类型），不阻止服务启动。
- **动态启用**：配置了 URL 但启动时 Garnet 尚未就绪，后台可按间隔重试；一旦接入成功则启用缓存（满足“尝试接入，接入成功则启用”）。若不想引入后台重连，可先做启动一次性探测；建议保留重连，因为生产重启顺序不保证依赖就绪。
- **运行时 fail-open**：任何缓存操作失败（超时、连接断开、序列化错误）都记录限频 warn/debug，业务请求回退数据库/直接跳过写入，不返回 500。
- **健康检查**：`/api/health/ready` 返回 `database` 与 `cache`（`disabled/connected/degraded`）状态；`/api/health` 与 `/api/health/live` 保持静态 `OK`。readiness 只依赖 DB；cache 故障不触发 systemd 重启。
- **配置校验**：`url` 为空或合法 `redis://`/`rediss://` URL；超时 > 0；非法配置 fail-fast 或明确降级（建议启动时报错提示配置格式错误，而不是静默禁用 - 只有为空才禁用）。Garnet 一般本地/内网可不用 TLS；若需 TLS 用 `rediss://` 并按 redis crate TLS feature 配置。

## 2. DFE 分层中的缓存位置

| 层 | 是否涉及缓存 | 说明 |
|---|---|---|
| `domain` | 否 | 纯规则，无缓存类型/键 |
| `flows` | 否 | 只读 fx/db 或生成计划；不查/不写缓存 |
| `fx/cache` | 是（唯一实现） | 封装连接、PING、JSON get/set/delete、版本号 bump、熔断、Noop 降级 |
| `fx/db` | 否 | 保持纯数据库访问，不内嵌缓存，避免读路径副作用混淆 |
| `api` / worker | 是（编排） | 查询路径做 cache-aside 读穿/回填；写操作提交后失效受影响 key/版本；任务变更不缓存 |

**调用规则**：
1. 读：`api` 先 `fx::cache::get_json<T>(key)`；命中且反序列化成功直接返回；未命中调用 `fx/db` 查询后 best-effort `set_json`（失败忽略）。
2. 写：`api`/worker 在 DB 事务**提交成功后**才调用 `fx::cache::bump_version(namespace)` 或 `delete(key)`；禁止事务未提交就失效，也禁止缓存写失败导致业务失败。
3. 缓存读取到损坏数据（反序列化失败）视为 miss：删除该 key 并回源 DB。
4. 不要在 worker 下载循环中对每张图频繁失效整个 namespace；可在任务完成/阶段提交后按领域批量失效一次（进度事件走广播，不缓存）。

## 3. 缓存对象、键与 TTL

缓存键包含 schema 版本、key_prefix、领域版本号（或实体 ID），键示例：
`telegrab:v1:albums:{version}:album:{id}`、`telegrab:v1:albums:{version}:list:{filter_hash}`。

| 对象 | 键/命名空间 | 内容 | TTL | 失效策略 |
|---|---|---|---|---|
| Album 详情 | `albums:{ver}:album:{id}` | Album JSON（含 tags 等只读视图，或只缓存 DB 行，由 api 组装） | 300s | 任何 album/pic 状态/关联变更后 `bump_version("albums")`（写后整体版本失效，避免复杂依赖；旧键自然过期） |
| Album 列表 `albums`（首屏/过滤页） | `albums:{ver}:connection:{hash(params)}` | Connection JSON（edges/pageInfo/totalCount） | 60–300s | 同上 |
| `albumSearch` / `albumList` | `albums:{ver}:search:{hash}` / `albums:{ver}:admin_list:{hash}` | `AlbumSearchResult` JSON | 60s | 同上 |
| Album 统计 `stats` | `stats:{ver}`（或 `albums:{ver}:stats`） | 统计 JSON | 60s | album/pic/cbz/tag 变更后 bump |
| Tag 列表 / 单 tag / 搜索 | `tags:{ver}:list` / `tag:{id}` / `search:{hash}` | Tag JSON/列表 | 300s | tag CRUD/关联变更后 `bump_version("tags")` |
| 相关标签 / 标签建议 | `tags:{ver}:related:{id}` / `suggest:{hash}` | Tag 列表 | 300s | tags/albums 写后 bump |
| OPDS feed（v1/v2 分页/tag/search） | `opds:{ver}:{feed}:{params_hash}` | 生成好的 XML/JSON 响应体 | 30–60s | album/pic/tag 写后 `bump_version("opds")`（也可共享 albums/tags 版本） |
| 完整性报告 | 不缓存（或 ≤5s，按需） | 实时文件校验，避免陈旧结论导致误修 | — | 不缓存优先 |
| 随机图集 | 不缓存（或 ≤10s） | 随机性/隐私偏好 | — | — |
| 任务列表/活跃任务/事件 | **不缓存** | 状态高频变化且一致性强；直接读内存/DB | — | 由 subscription `events` 推送更新 |

**版本号机制**：
- 每个领域一个版本计数（如 `telegrab:ver:albums`、`ver:tags`、`ver:stats`、`ver:opds`），可合并为少数几个避免不一致；`bump_version` 用 `INCR`。
- 读路径需要先取版本号（可短缓存版本号本身 1–2s，或每次 `GET` 一次版本；相比多个 key 失效，版本号单 key 开销小；注意不要缓存过久导致写后读到旧版本）。
- 版本号丢失/Garnet 重启回退到 0：旧缓存键可能被重新读取（若 Garnet 持久化）或用 `FLUSHDB`；因缓存可随时清空，建议 Garnet 关闭持久化或使用独立实例，键带前缀避免与其他数据混用；启动启用时可选 `PING` 后不强制 flush。
- 另一种方案：写后删除精确键 + 列表键无法枚举（避免 `KEYS`/`SCAN`），因此采用版本号更简单可靠；个人规模可接受旧键 TTL 过期。

## 4. 失效矩阵（api / worker 提交后动作）

| 写操作/流程 | DB 提交后需失效 | 备注 |
|---|---|---|
| 1a `addAlbum` / `addAlbums` 新增 Album | albums 版本（列表/搜索/统计/OPDS） | `addAlbums` 批量一次提交后 bump 一次 |
| 1a 重复导入（未写库） | 无需失效 | duplicated 返回 |
| 1b `HtmlParse` / `HtmlParseAll` 保存解析 | albums 版本 + opds 版本（stat） | 若缓存了 album 详情也覆盖 |
| 2a `DocDownload` 更新 pic status / album status=2 | albums + opds + stats | 任务完成/阶段结束时 bump；如需实时详情可同时删 album:{id} |
| 2b `CbzArchive` 保存 cbz + album status=3 | albums + opds + stats | |
| 3 `PicDownload` 单图/album 状态变化 | albums + opds + stats（或至少 album:{id} + 列表版本） | 懒加载高频，避免每个 pic 都 bump；批量/任务结束时 bump 一次 |
| 4 标签 CRUD/关联/批量 | tags + albums + opds + stats（涉及关联时） | 一次事务提交后 bump |
| `updateAlbum` / `deleteAlbum` / `deleteAlbums` | albums + tags（标签计数）+ opds + stats | |
| `repairAlbumIntegrity` / 删除损坏数据/重新入队 | albums + opds + stats | 若只入队下载任务，任务完成时再失效 |
| `enqueueTask` / `enqueueAlbums` / `retryTask` / `cancelTask` / `cleanupCompleted` | 无需缓存失效（任务不缓存） | 事件订阅实时推送 |
| worker `ScanDir` / `RemoveCbz` / `FSCbz*` 改变 cbz 关联或 album 状态 | albums + opds + stats（若涉及） | 按实际写库操作判断 |

> 若某个 mutating 路径在事务中失败或回滚，不得执行失效；实施时把失效放在提交成功后的同一 api/worker 编排分支，最好用统一的 `post_commit_actions` 结构避免遗漏。

## 5. 实现结构（建议）

```
telegrab-fx/src/cache/
├── mod.rs        # CacheClient 枚举/结构：Disabled(Noop) | Redis(Garnet)
│                 # 配置解析、连接管理、PING、熔断、超时包装、脱敏日志
├── codec.rs      # JSON 序列化 + schema_version + 损坏数据处理
└── keys.rs       # key 生成、版本号 namespace、hash 参数规范化（稳定序列化）

telegrab-api/src/state.rs     # AppState 持有 Arc<CacheClient>；启动时 probe（非阻塞或超时）
telegrab-api/src/startup.rs   # 可选后台重连任务（与 GracefulShutdown 协作退出）
telegrab-api/src/schema/...   # 列表/详情查询处接入 cache-aside；mutation 提交后失效
telegrab-task/src/worker.rs   # 任务完成/提交后调用 fx::cache 失效（经共享 cache handle 或回调）
```

**关于接口抽象**：
- `fx/cache` 内部可以定义一个小 trait（如 `CacheBackend`）用于 `Noop`/`Redis`/测试 fake，但该 trait 仅属于 fx 内部，不进入 flow 签名，不复制 DB CRUD 端口。
- `AppState` 持 `Arc<CacheClient>`（或 `Option` + status），`TaskContext` 传入同一 handle 供 worker 提交后失效；无缓存时调用为廉价 no-op。
- 连接使用 `ConnectionManager` 自动重连；若使用 `deadpool-redis` 等池方案，注意设置获取超时/最大连接数；每个操作外层 `tokio::time::timeout(op_timeout_ms)`，避免拖慢 DB 请求。
- 不要在缓存操作持有 DB 事务/锁；读路径先取缓存再 DB，避免事务跨缓存 I/O。

## 6. 失败模式与运维

| 场景 | 行为 |
|---|---|
| 未配置 `cache.url` | Disabled，无连接尝试、无日志噪音（启动 info 说明 cache disabled） |
| 配置了但 Garnet 未启动/地址错 | 启动等待 ≤500ms → warn（脱敏）→ Degraded/Noop，后台每 60s 重试；服务正常启动 |
| 运行中断线/超时 | 当前请求回退 DB/跳过缓存写；熔断 30–60s 后半开探测；日志限频避免刷屏 |
| 缓存数据损坏/旧 schema | 反序列化失败删除 key 并回源 DB；schema_version 变化后旧键不再命中并随 TTL 过期 |
| Garnet 数据清空/重启 | 所有 key miss，自动回源 DB 回填；版本号从零/默认值重建，只要键含版本即可 |
| 内存不足（Garnet） | 建议给 Garnet 配置 maxmemory/淘汰策略（如 `volatile-lru`/`allkeys-lru`），缓存键均带 TTL；淘汰导致 miss 可自动回源 |
| 缓存与 DB 不一致（提交后失效失败） | 记录错误告警；因读穿有 TTL，最坏情况读到短时旧数据；关键写路径可在失效失败时记录 metric/告警，但不回滚业务事务；需要强一致的接口（任务/详情写后立即读）可绕过缓存或直接返回写后的实体 |

**安全**：缓存可能包含 album 标题/标签等私有数据，Garnet 仅监听内网/Unix socket（按部署），不暴露公网；URL 密码不写日志；`FLUSHDB`/`KEYS` 等危险命令不用于正常业务代码。

**可选缓存依赖/feature**：
- 在 `telegrab-fx/Cargo.toml` 引入 `redis`（带 `tokio-comp`/`connection-manager` 等最小 feature，版本以 workspace 当前 Rust 1.85+/edition 2024 兼容为准，落地时按 `cargo add` 确定具体版本并审核 `deny.toml`/CVE）。
- 若希望缩小二进制/编译面，可给 `telegrab-fx` 增加 `cache` cargo feature：未启用时只编译 `NoopCache`；默认是否启用由部署决定（建议默认启用以便配置即生效，或在发布说明中明确）。

## 7. 测试与验证

- **单元测试（`cargo test`，无需 Garnet）**：`CacheClient` 的 Disabled/noop、内存 fake 的 get/set/TTL/版本 bump、序列化版本/损坏回退、熔断状态转换、超时行为；api 读穿测试（用 fake 或 Noop 对比 DB 结果）；写操作后版本递增导致旧 key 不再命中；脱敏日志测试。
- **可选 Garnet 集成测试（`#[ignore]` + `TELEGRAB_TEST_REDIS_URL`）**：
  - 未设置环境变量时测试直接跳过（`return`），不阻塞普通 CI；
  - `PING`、JSON、`EXPIRE`/TTL、`INCR` 版本、断连后重连/降级、并发读写。
  - CI 可在 server job 增加 Garnet service（镜像/启动方式按 Garnet 官方发布确定）并设置 `TELEGRAB_TEST_REDIS_URL`；也可作为部署前手工验证项。
- **人工验证**：启动时分别测试未配置/配置正确/配置错误/Garnet 中途停止再恢复；确认日志状态、健康接口、业务请求不失败；验证写后缓存失效（可用日志或临时 debug 指标观察 hit/miss）。
- **不测试/不要求**：不要求所有 CI 环境安装 Garnet；不把缓存作为测试通过的必要条件。

## 8. 优先级与实施顺序

- 优先级：**中/可选**；不阻塞 DFE 与 album 迁移。
- 建议在 DFE flow/fx 迁移稳定、API 查询/写路径已统一通过 fx 后接入：
  1. 增加 `CacheSettings` 配置与校验/文档；
  2. 实现 `telegrab-fx/src/cache`（Disabled/Redis + probe + 超时 + 熔断 + 重连）；
  3. api 读路径 cache-aside 接入（先 Album 详情/列表/albumList/OPDS）；
  4. api/worker 写路径统一提交后失效（表格 §4）；
  5. 测试（fake + 可选 Garnet）与真实部署环境验证（含 Garnet 启停、故障降级）。

## 9. 与当前文档的差异摘要

- 原有 6 份文档未包含缓存设计；本方案是新增横切能力，不改业务 Flow 编号与业务规则。
- 对现有设计的调整：在 DFE 目录中增加 `telegrab-fx/src/cache/`；在 api/worker 增加读穿与提交后失效钩子；在基础设施增加配置/健康/日志/测试项；在 worker 改进中增加 DFE 迁移后的缓存失效接入步骤；前端/GraphQL schema 不需要因缓存改变。
