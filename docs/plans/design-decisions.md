# DFE 改造设计决策与差异说明

> **实施状态（2026-12-28）**：DFE 后端改造、album 命名迁移、可选缓存、worker/基础设施改进与 animal-island 前端重写均已落地；本文档保留设计决策与差异说明，当前运行事实以代码、根 README、`web/agent.md`、`server/README.md` 为准。前端组件库缺口与验证见 `animal-island-verification.md`，上游反馈见 animal-island 仓库 `docs/ADOPTION-FEEDBACK.md`。
> 本文档集中记录本轮对 telegrab DFE 方案的设计取舍、相对旧版文档的变化，以及新增可选缓存层的设计定位。
> 具体细节分别落在 `dfe-business-model.md`、`dfe-naming-conventions.md`、`dfe-test-plan.md`、`dfe-frontend-plan.md`、`infrastructure-improvements.md`、`worker-improvements.md`、`dfe-cache-plan.md`。

## 1. 设计结论摘要

保持原有业务目标与主链路不变：

```
导入 URL → 解析页面 → 下载图片 → 打包 CBZ → 在线浏览 / CBZ 阅读器 / OPDS 阅读器
```

采用 9 个业务流程建模（流程 2 拆分为 2a 下载图片、2b CBZ 归档），保留 Album/Pic/Tag/Task 核心概念、GraphQL 作为唯一业务 API、REST 仅资源服务、OPDS 独立 feed、systemd + Caddy 私网部署。新增**横切的可选缓存层**，但缓存不改变业务流程编号和业务正确性。

### 1.1 核心架构结论

1. **严格遵循 DFE manifesto**：`domain` 纯规则；`flows` 通过 `fx/db` 只读 + 应用规则，返回结果/执行计划，不持久化、不抓取/下载/打包、不写缓存、不入队任务；`fx` 封装 DB/HTTP/文件系统/缓存；`api` 及 `telegrab-task` 的 worker（api/worker 适配层）负责事务、调用 flow、通过 fx 执行副作用、提交后缓存失效/事件/入队。
2. **crate 布局确定为独立 crate + 保留 model**：
   - `telegrab-domain`（新增，纯规则）
   - `telegrab-model`（保留，实体/DTO/GraphQL 注解类型）
   - `telegrab-fx`（由 `telegrab-db` 扩展：db/fetch/archive/cache）
   - `telegrab-flows`（新增，流程只读/计划）
   - `telegrab-api`（由 `telegrab` 重命名，二进制仍可名 `telegrab`）
   - `telegrab-task`（api/worker 适配层，不依赖 api crate）
   - `telegrabber`（独立 CLI）
   - 迁移统一位于 `server/migrations/`。
3. **业务状态语义**：`album.status` 0=imported、1=parsed/processing、2=pics downloaded、3=cbz linked；完整图集判断使用 `status >= 2`（`AlbumStatus::Complete`），OPDS 必须包含 status=2 和 status=3。
4. **API 以真实 schema 为准**：当前 mutation 为 `addAlbum`/`addAlbums`/`enqueueAlbums`/`enqueueTask`/`cleanupCompleted`/`retryTask`/`cancelTask` 等，subscription 为 `events`；不假设存在 `importAlbum`、`archiveAlbum`、`taskEvents`、`clearCompletedTasks`。新增 `albumList` 用于管理员 offset 分页；`albums` 保持 Relay 游标分页。
5. **测试策略**：不引入 `DbPort/FetchPort` 全量 trait 端口；domain 与纯计划 flow 单测，读取型 flow/fx-db/migration/api 使用真实 PostgreSQL 临时库（唯一库名 + RAII + `DROP DATABASE ... WITH (FORCE)`），fx/fetch 用本地 mockito，fx/cache 用 fake/noop，Garnet 集成测试由环境变量可选启用。
6. **运维改进**：systemd 使用 `Type=notify`、`NotifyAccess=main`、`READY=1`、集中式 `sd_notify` 心跳、`[Unit]` 中的 `StartLimit*`；修正 request_id span 已有事实、错误处理事实、迁移命名事实等。
7. **可选缓存层**：配置了 Garnet/Redis（RESP）URL 才尝试接入；接入成功启用，未配置/连接失败自动降级 Noop；读写失败不影响业务；由 api/worker 做 cache-aside + 提交后版本失效，flow/domain 不感知。

## 2. 与旧版文档的主要差异

### 2.1 业务模型

| 方面 | 旧版描述 | 本设计 | 差异原因 |
|---|---|---|---|
| 流程 1a/1b/2 | flow 内写库、抓 HTML、下载、打包 | flow 只读/返回计划；api/worker 执行副作用和事务 | 旧版违反 DFE 宣言与自身 §0 定义 |
| 流程 2 | 单一 `archive_album` 完成下载+归档 | 2a `DocDownload` 下载图片 + 2b `CbzArchive` 打包，对应现有 TaskType | 与当前任务模型一致，避免无谓合并 |
| 状态语义 | 0/1/2，OPDS 只查 status=2 | 0/1/2/3，完整判断 status >= 2，OPDS 含 status=3 | 当前 DB 状态有 3=cbz linked，status=2 会漏图集 |
| 流程 7 | 仅嵌入 worker，无独立 API | 嵌入下载检查 + 显式 `integrityReport`/`repairAlbumIntegrity` | 当前已存在独立完整性 API |
| 分页 | 曾计划统一 offset 并删除 Gallery 游标 | `albums` 保留 Relay 游标；`albumList` 新增 offset | 不破坏现有前端 Relay Connection |
| GraphQL API | 混用/臆造名称 | 以当前 `schema.graphql` + 新增 `albumList` 为准 | 与真实代码一致，破坏式改名单独立项 |
| 任务管理 | 清理“异步入队”、同步读混写 | 明确当前 `cleanupCompleted` 同步清理、`tasks` 暂无分页；后续增强单独立项 | 与当前实现和 GraphQL schema 一致 |
| 缓存 | 无 | 新增可选横切缓存层（失败降级） | 新需求，不影响业务流程 |
| 前端 UI 实现 | shadcn/ui + Radix + Tailwind + sonner + lucide | 使用自研 `animal-island`（`@animal-island/react` + icons + styles）重写全部 UI 并验证组件库能力；移除旧 UI/样式依赖 | 用户新增前端重写目标；业务逻辑 Relay/TanStack/Zustand 保持不变，详见 `animal-island-ui-rewrite.md` |

**差异量级**：业务目标与用户可见主链路约 80% 保持不变；约 20% 是修正/补全（2a/2b、状态机、OPDS、流程 7、分页策略、API 实际名称、缓存横切）。

### 2.2 架构与工程实现

| 方面 | 旧版描述 | 本设计 |
|---|---|---|
| crate 布局 | 业务建模写在 `telegrab-core/src/*`，测试方案又按独立 `domain/fx/flows/api` crate，且没有 `telegrab-model` | 统一独立 crate + 保留 model，明确依赖方向 |
| flow 签名/测试 | 命名约定用 `pool` 直调 fx，测试方案改成 `DbPort/FetchPort` 泛型端口 | 统一直接调用 fx 只读函数；纯计算 flow 单测 + PG 集成测试 |
| 分页返回 | `normalize_pagination` tuple 顺序两文档矛盾、`SortColumn` 缺 `PageDate` | `PageWindow { limit, offset }` 结构体，补全 `PageDate` 和枚举映射 |
| album 迁移 | 只有表 rename，列 rename 在注释中 | 完整 SQL：表 rename + `pic`/`cbz` 列 rename + 约束/序列；SQL 字符串、task_type JSON 兼容、前端 `albumId`、备份/回滚/停机窗口 |
| 测试 DB | pid 同名库 + 失效的 Mutex + 错误 `001_init.sql` 路径 | `pid + AtomicU64` 唯一库名 + RAII + 完整迁移 + `WITH (FORCE)`；修正 Cargo 命令与 CI 对齐 |
| 前端 | React Router/admin-albums 文件名错、类型导入路径错、漏 `AlbumImage` prop、假设 mutation 名称错 | TanStack Router 嵌套路由 + `routeTree.gen.ts`，修正生成物路径，准确列出调用方/prop 消费方，按真实 mutation |
| systemd | Watchdog 无通知协议，StartLimit* 放错 section，双重心跳 | `Type=notify` + `READY=1` + `NotifyAccess=main`，集中心跳，`sd-notify` 正确依赖，`[Unit]` 位置 |
| 日志/错误 | request_id 未注入 span、core/task 用 anyhow、迁移命名不一致等误判 | 按实际代码修正：span 已存在、仅 CLI 用 anyhow、迁移命名已合规 |
| worker | reqwest timeout 误判、broadcast 误判、worker.count=0 误判、重试不持久化、Dead 缺跨层同步、4.2/4.9 自相矛盾 | 逐项修正；去重覆盖全部 TaskType；重试持久化/终态跨层；超时协作取消与原子文件写 |
| 缓存 | 无 | 新增 `dfe-cache-plan.md`：启动 probe + 降级/重连 + 熔断 + 版本失效 + TTL + 分层编排 |

**差异量级**：架构与落地细节约 40%~50% 重写/修正；主要是消除旧文档内部矛盾与对当前代码的错误事实，而不是推翻业务方向。

## 3. 可选缓存方案设计取舍（摘要）

完整设计见 `dfe-cache-plan.md`，关键决策：

- **为什么放在 fx/cache + api 编排**：缓存是外部基础设施交互，放 fx；读写编排和提交后失效属于 api/worker 职责；flow 不感知缓存，保持 DFE 纯度和可测试性。
- **为什么 fail-open**：缓存不是事实源；Garnet 未启动/网络超时/数据损坏时回退 DB，避免缓存成为新的故障点。启动只等待短超时（默认 500ms），后台可重连动态启用。
- **为什么用版本号失效**：列表/搜索缓存由多参数组成，精确删除需要枚举键（`KEYS/SCAN` 不适合生产）；按领域版本号 `INCR` 后，读请求拼入新版本号，旧键自然过期，O(1) 且简单可靠。
- **为什么部分对象不缓存**：任务列表/活跃任务要求强实时且已有 subscription 推送；完整性报告是文件实时校验，缓存会导致误修；随机图集无缓存价值。
- **为什么默认关闭/按配置启用**：部署环境是否运行 Garnet 不确定；空 URL 不引入网络请求；配置后尝试接入、成功才启用，符合现有单实例私网部署的渐进式运维方式。
- **为什么不用缓存做测试必需依赖**：单测用 Noop/fake 覆盖缓存逻辑和 api 编排；Garnet 集成测试仅在 `TELEGRAB_TEST_REDIS_URL` 设置时运行，避免阻塞普通 CI。

## 3.1 前端组件库重写的设计取舍（摘要）

完整方案见 `animal-island-ui-rewrite.md`。核心决策：

- **只重写 UI 层**：Relay 数据层、TanStack Router 路由与 hooks、Zustand store 逻辑不变，避免组件库验证演变成业务重写。
- **直接使用 animal-island 组件 + 自有布局 CSS**：不保留 shadcn/Radix 并行实现，最终移除 Tailwind/shadcn/sonner/lucide/Geist；少量本地 wrapper 仅用于库缺口（Textarea/布局/图标映射），并记录原因。
- **组件库缺口显式管理**：`Textarea`、独立 `Label`、深色主题、多选 Select 等由 telegrab 侧记录并提供最小复现/契约建议，优先通过组件库契约流程补全；临时绕过不形成第二套组件库。
- **主题**：组件库无深色主题 → telegrab 用 `[data-theme="dark"]` 覆盖 `--animal-*` token，并验证对比度/硬编码色值，结果反馈组件库。
- **依赖可复现**：组件库发 alpha 包到 registry 或内部 tarball；本地 `/mnt/hitachi/...` 只用于开发联调，不写入仓库。
- **后端先行、前端最后一步切换**：后端完成 album 迁移、DFE、缓存与 worker 改进（`albumList` 可先做纯新增，现有 `docId` 暂不动）；前端重写阶段一次性同步 `docId→albumId`（不保留 deprecated 别名）并替换为 animal-island，减少中途兼容层。
- **组件库验证产出**：覆盖矩阵（组件/受控 API/主题/通知/表单/数据展示/弹层/图标/a11y/性能）+ 反馈闭环（契约/测试/PR）+ alpha 升级策略。

## 4. 设计中的不做/延后事项

以下事项保持独立演进，不与 DFE/album 迁移捆绑，避免范围膨胀：

- GraphQL mutation 名称强制重命名（如 `addAlbum` → `importAlbum`）；保持现有名称。
- `docId → albumId` 的兼容期别名：**不做**；后端阶段保持 `docId` 不变，前端重写阶段一次性切换后端 schema/前端/生成物，不保留 deprecated 窗口。
- `albums` 游标分页改为 offset；保留双分页，仅统一 `albums` 内部 cursor 语义可单独评估。
- GraphQL `albums` 参数改 Input Object；需同步前端与 Relay，单独立 RFC。
- TaskType 变体 `DocDownload` 重命名为 `AlbumDownload`；需处理 `task.task_type` jsonb 历史兼容，单独迁移。
- worker 自动重试/死信/并发控制先完成低风险修复，DFE flow/fx 迁移后再做第二批。
- 缓存只做可选性能层，不做跨实例分布式锁/强一致缓存/消息队列替代。

## 5. 文档与实现状态

**已实施（2026-12-28）**，提交顺序对应 `dfe-business-model.md` §8：

| 阶段 | 状态 | 落点 |
|---|---|---|
| 迁移准备/备份 | 已完成 | `server/migrations/` 集中；`scripts/backup_db.sh` + systemd timer + deb 打包 |
| album 命名迁移 | 已完成 | DB 迁移 `20261228000000_rename_doc_to_album.sql`；GraphQL `docId → albumId`（无 deprecated 别名）；前端一次性切换 |
| DFE crate/目录重组 | 已完成 | `telegrab-model/domain/fx/flows/api/task/telegrabber`；`telegrabber` feature gate 去除 DB/GraphQL/cache/hash 依赖 |
| 逐流程迁移 | 已完成 | flows 严格只读/计划；写操作在 api/worker/fx；`parse_flow` / 只读 album flows |
| 可选缓存层 | 已完成 | `telegrab-fx::cache`（Garnet/Redis RESP，fail-open）+ api/worker 失效 + OPDS 缓存 + ignored 集成测试 |
| 基础设施其余项 | 已完成 | systemd notify/watchdog、health live/ready、JSON 生产日志、panic 清理、CI cargo audit、配置文档 |
| Worker 第二批改进 | 已完成（前端 Dead 暴露除外） | 并发上限、持久化退避重试、Dead（GraphQL 暂映射 `FAILED`）、CAS、服务端去重、超时/原子写 |
| 前端 animal-island 重写 | 已完成 | `albumId`/`albumList`/AdminAlbums、全部路由 UI 迁移、移除 shadcn/Radix/Tailwind/Geist 等旧依赖 |
| 组件库缺口 | 已记录，未上游修复 | 见 `animal-island-verification.md`；telegrab 保留最小本地 token wrapper |

剩余非阻塞项：`generateDocPath` 可选改名未执行；前端 Dead 状态未暴露（GraphQL 暂映射 `FAILED`）；运行态视觉/交互验收与组件库上游缺口（Textarea/Label/深色主题等）。前端 `pnpm lint` 已清零并接入 CI。
