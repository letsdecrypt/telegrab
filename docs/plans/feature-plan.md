# TeleGrab 功能规划

- **状态**：草案 v1
- **日期**：2026-12-13
- **范围**：后端功能梳理与分拆、前端浏览体验与管理功能增强、GraphQL API 演进
- **配套**：[migration-plan.md](./migration-plan.md) —— monorepo 迁移计划（先迁移 M0，再重构 M1）

---

## 1. 现状盘点

### 1.1 系统组成

| 组件 | 仓库 | 技术栈 | 现有职责 |
|---|---|---|---|
| 后端 `telegrab` | letsdecrypt/telegrab | Rust · axum · async-graphql · sqlx/PostgreSQL | telegra.ph 页面解析、图片下载、CBZ 归档、标签、内存任务队列、REST/GraphQL/OPDS API、静态资源 |
| 前端 `hello-relay` | jonirrings/hello-relay | React 19 · Relay 21 · TanStack Router · Tailwind v4 + shadcn（纯 CSR SPA，SSR 随迁移 Phase 3 移除） | 图集画廊、阅读器（虚拟化）、搜索、标签管理、任务中心（WS 实时） |

### 1.2 已具备的能力

**后端**

- HTML 解析提取标题/日期/图片链接；批量下载；CBZ 归档（内含 ComicInfo.xml，兼容 Komga）
- 标签系统 + 从标题自动提取作者/社团/原作（tag_suggestion）
- 文件系统监控（notify），自动发现 CBZ 增删
- 异步任务队列：多 worker 并行、broadcast 事件（GraphQL subscription）、自动清理（`max_completed_tasks: 100`、`max_total_tasks: 1000`）
- API：REST（`/api/doc`、`/api/pic`、`/api/cbz`、`/api/task`、`/api/health`、`/resource/*`）+ GraphQL（13 query / 10 mutation / 1 subscription）+ OPDS
- 优雅停机（TaskGuard RAII）、UDS socket 激活部署（systemd + Caddy）

**前端**

- 当前实现为 SSR（Hono + 流式渲染 + `__RELAY_DATA__` hydration）；已决策收敛为**纯 CSR SPA**（内网自用，无 SEO/公网首屏诉求，SSR 设施随迁移 Phase 3 移除）
- 画廊（行级虚拟化，2–7 列响应式）、阅读器（项级虚拟化、横/纵布局、RTL/LTR、IndexedDB 阅读进度）
- 搜索、标签页、标签管理、任务中心（graphql-ws 订阅 + Zustand）
- 管理面：增删改图集、标签管理、入队、清理已完成任务

### 1.3 主要差距（重构动机）

**后端**

1. **telegrab-core 杂糅**：HTTP 客户端、页面解析、图片下载、归档、业务编排、OPDS、工具函数混在一个 crate
2. **server crate 过重**：`state.rs`（288 行，AppState + QueueState）与 `worker.rs`（640 行，worker 循环 + fs 监控）本质是任务运行时，却住在 HTTP 服务 crate 里
3. **任务队列纯内存**（`VecDeque` + `DashMap`）：重启即丢，无重试/取消/优先级
4. **无重复导入检测**：同一 URL 重复 `addAlbum` 会产生重复图集
5. **REST 与 GraphQL 双轨 CRUD**：`controller/` 与 `schema/` 职责重叠
6. **schema.graphql 手工同步**：前端持有一份拷贝，无漂移校验
7. **遗留依赖**：systemd 声明 `Requires=garnet.service`、存在 `scripts/init_redis.sh`，但代码中零 Redis 引用；telegrabber 经 core 传递依赖 telegrab-db（README 却声称"无需数据库"）
8. **零测试、无 CI**

**前端**

1. 管理薄弱：无批量操作、任务无重试/取消入口、元数据编辑器未覆盖 ComicInfo 全字段、无批量导入
2. 浏览体验基础：无排序/筛选 UI、阅读器无缩放/键盘/预加载/缩略图导航、无统计与收藏
3. dev 代理指向生产域名 `https://telegrab.o0x0o.cn`，对本地联调不友好
4. 文档与实际有出入（spec.md 的 mutation 清单早于当前 schema）

---

## 2. 后端功能梳理与分拆

### 2.1 功能域盘点

| 功能域 | 现状位置 | 现有内容 | 缺口 |
|---|---|---|---|
| 抓取域 | `core/http_client.rs`、`core/service/doc.rs`（解析部分）、`service/pic.rs`（下载部分） | HTTP 连接池、UA 伪装、页面解析、图片下载 | 重试退避、限速、内容校验、图片 hash 去重 |
| 归档域 | `core/archiver.rs`、`core/service/cbz.rs` | CBZ 打包、ComicInfo.xml 生成 | 缺图检测、重打包任务 |
| 目录域 | `core/service/{doc,pic,tag,tag_suggestion}.rs`、`telegrab-db` | 图集/图片/标签 CRUD、标签建议、游标分页 | 组合过滤、统计、重复检测 |
| 任务域 | `server/{state.rs, worker.rs}` | 内存队列、worker 池、fs 监控、broadcast 事件、自动清理 | 持久化、重试/取消、优先级、历史 |
| API 域 | `server/{controller/, schema/}` | REST CRUD + GraphQL + OPDS + `/resource` 静态资源 | REST/GraphQL 收敛、认证、schema 导出 |
| 运行时域 | `server/{startup, listener, telemetry, shutdown_signal, configuration}`、`core/{graceful, config}` | 配置加载、多监听（TCP/UDS）、优雅停机、日志 | 配置目录与 cwd 耦合（迁移期处理） |

### 2.2 目标结构（两步走）

**Step 1（M1 执行）—— 模块归位 + 任务域独立成 crate**（✅ 2026-12-13 结构重构完成）

```
crates/
├── telegrab-model      # 不变：实体 + DTO
├── telegrab-db         # 不变 + 新增 task 仓储（持久化）
├── telegrab-core       # 内部按域分模块：fetch/ · archive/ · service/ · runtime/
├── telegrab-task       # 新增：QueueState、worker、fs watcher、事件广播（从 server 拆出）
├── telegrab            # 瘦身：REST + GraphQL + OPDS + 装配/启动
└── telegrabber         # CLI（不变）
```

**Step 2（M2+ 可选）—— fetch / archive 升格独立 crate**

动机：telegrabber 声称"无需数据库"，但经 core 传递依赖了 telegrab-db。把抓取与归档升为 `telegrab-fetch` / `telegrab-archive` 后，CLI 只依赖二者 + model，彻底摆脱 db 传递依赖；未来批量导入工具也可独立复用抓取/归档能力。

### 2.3 移位明细

| 现位置 | 去向 | 说明 |
|---|---|---|
| `telegrab/src/state.rs`（QueueState 部分） | `telegrab-task/src/queue.rs` | AppState 保留在 server crate |
| `telegrab/src/worker.rs`（640 行） | `telegrab-task/src/{worker.rs, watcher.rs, events.rs}` | 按"循环 / fs 监控 / 事件"三拆 |
| `telegrab-core/src/http_client.rs` | `telegrab-core/src/fetch/http.rs` | 连接池与请求封装 |
| `service/doc.rs` 页面解析逻辑 | `telegrab-core/src/fetch/parser.rs` | 解析与存储解耦 |
| `telegrab-core/src/archiver.rs` | `telegrab-core/src/archive/` | 含 ComicInfo 生成 |
| `telegrab-core/src/service/` | 原地保留 | 业务编排层（doc/pic/cbz/tag/tag_suggestion） |
| `telegrab/src/{model/, repository/}` | ✅ 已删除 | 纯 re-export shim，历史遗留 |
| `controller/{doc,pic,cbz,task}.rs` | 评估收敛 | CRUD 以 GraphQL 为唯一来源；REST 保留 health / resource / opds（见 2.5 P0） |

### 2.4 目标依赖关系

```mermaid
graph TD
  server["telegrab（server 二进制）<br/>REST + GraphQL + OPDS + 装配"] --> task["telegrab-task<br/>队列 + worker + fs 监控"]
  server --> core["telegrab-core<br/>fetch + archive + service"]
  server --> db["telegrab-db<br/>仓储 + 迁移"]
  task --> core
  task --> db
  core --> db
  db --> model["telegrab-model<br/>实体 + DTO"]
  core --> model
  cli["telegrabber CLI"] --> core
  cli --> model
```

### 2.5 后端功能增强清单

**P0 —— 随 M1 重构落地**（✅ 全部完成 2026-12-13）

| 功能 | 内容 | 验收 |
|---|---|---|
| 任务持久化 | ✅ 已完成（2026-12-13）：task 表迁移 + 仓储；入队即落库、状态变更写回；启动 reset_processing + rehydrate（PENDING 重入队、PROCESSING 复位重跑、近 N 条完成/失败任务作为历史载入）；清理同步删行 | ✅ 已实测：kill -9 后重启自动续跑（含级联任务）；`tasks` 查询跨重启可见历史 |
| schema 导出 | ✅ 已完成：`cargo run --bin export-schema`（lazy pool，无需数据库）+ `scripts/sync-schema.sh` + CI diff 校验；`web/schema.graphql` 已切换为导出的规范版本 | ✅ CI schema-sync step |
| 重复导入检测 | ✅ 已完成：`addAlbum` 幂等（url 已存在返回既有图集 + `duplicated: Boolean!`，additive）；并发竞态由 unique(url) + 唯一冲突兜底查询处理 | ✅ 已实测同 URL 二次导入不产生重复 |
| schema 导出 | `telegrab --export-schema`（async-graphql SDL）输出 `server/schema.graphql`；配套脚本同步到 `web/` | 导出结果与前端现有 schema.graphql 一致（API 冻结验证） |
| 重复导入检测 | `doc.url` 唯一索引；`addAlbum` 幂等：已存在则返回既有图集并标记 duplicated | 同 URL 二次导入不产生重复图集 |
| REST 收敛 | ✅ 已完成：REST 仅保留 `/api/health`、`/resource/*`、OPDS、`/graphql`（含 GraphiQL/WS/SDL 导出）；doc/pic/cbz/task CRUD 由 GraphQL 独占 | 已验证 404（2026-12-13） |
| 遗留清理 | ✅ 已完成：移除 systemd `garnet.service` 依赖与 `scripts/init_redis.sh` | 无 Redis 依赖服务全功能（2026-12-13） |
| 测试基线 | ✅ 已完成 28 个测试：parser（5，fetch 抽出纯函数+fixture）、tag_suggestion（5）、archiver（3，tempdir+zip 读回）、queue（6+，含生命周期/清理）、global ID roundtrip（3）；GraphQL 冒烟由本机实测覆盖 | `cargo test --all-features` 全绿，CI 已挂 |

**P1 —— M2 管理核心（配合前端管理功能）**（✅ 后端与前端管理功能已完成 2026-12-13；元数据编辑器全字段表单与资源体检页遗留）

| 功能 | 内容 |
|---|---|
| 任务管理 API | ✅ 已完成：`retryTask`/`cancelTask` mutation；Task 增加 `retryCount`/`maxRetries`（`failedReason` 与既有 `error` 字段语义重复，未重复实现）；新增终态 `CANCELLED`。cancel 仅对 Pending（含重启残留行），running 拒绝 |
| 批量 mutation | ✅ 已完成：`addAlbums(urls, enqueue)`（域校验+幂等）、`deleteAlbums(ids)`、`enqueueAlbums(ids)`、`batchTagAlbums(albumIds, tagIds, add)` |
| 抓取健壮性 | ✅ 已完成：全局 200ms 限速（CAS slot）；网络错误/5xx 指数退避（500ms/1s/2s×3），4xx 快速失败；下载 Content-Type 必须 image/* |
| 统计 API | ✅ 已完成：`stats { albumCount imageCount tagCount cbzCount failedTaskCount picBytes cbzBytes storageBytes }`（存储大小走阻塞线程磁盘遍历） |
| 重复检测 | ✅ 已完成：`duplicateAlbums`（导出名与计划略异）：标题归一化（小写字母数字）分组，≥3 字符 key，URL 重复由 unique 约束天然不存在 |

**M2 前端管理功能（2026-12-13 完成）**：/tasks 独立页（重试/取消/清理 + 运行中卡片）、/import 批量导入（URL 解析 + 分域反馈 + 自动入队选项）、/duplicates 重复处理（保留建议 + 勾选删除）、画廊选择模式（批量入队/打标/删标/删除浮动操作栏）、全局导航。遗留：元数据编辑器 ComicInfo 全字段表单、资源体检页。

**P2 —— M3+**（✅ 组合过滤已实现 2026-12-13；其余 P2 项归 M4）

| 功能 | 内容 |
|---|---|
| 组合过滤 | ✅ 已完成：`albums` 查询新增（additive）：`status`、`tagIds`（Tag 全局 id，ALL 语义）、`dateFrom/dateTo`（page_date 闭区间）、`minCount/maxCount`（page_count）、`sortBy`（ID/TITLE/PAGE_DATE/PAGE_COUNT）。无过滤/排序走原 id-seek 路径，行为不变；带过滤切换为 offset 分页（cursor 为行偏移，doc.id 稳定 tiebreaker）；SQL 全部 QueryBuilder 绑定 |
| AlbumStatus enum | 暴露语义化状态枚举（现 `status: Int!`），兼容期与 Int 并存（M4） |
| 图片完整性 | 图片按内容 hash 存储/去重；缺图自动补抓任务（M4） |
| 认证 | 读公开；全部 mutation + 任务 API + `/resource` 写操作支持 `X-Admin-Token`（env 配置，可关闭）（M4） |
| 定时任务 | fs 周期扫描、失败任务自动重试上限策略（经决策暂不做） |
| OPDS 完善 | ✅ 已完成（2026-12-13）：分页、按最新排序（v2 `?sort=recent`）、标签目录导航层级（v1 `/tags.xml`、v2 `/tags.json`）；可选认证未做 |

### 2.6 API 演进原则

- **全部 additive**：不删既有字段/mutation，前端零破坏升级
- 每次后端 schema 变更走固定流程：`--export-schema` → 同步脚本更新 `web/schema.graphql` → `pnpm relay` 重编译 → CI 校验（M1 建立机制）
- REST 只减不增（收敛到 health / resource / opds）

---

## 3. 前端功能规划

### 3.1 浏览体验（M3 为主）

**✅ M3 浏览体验已完成（2026-12-13）**：画廊排序下拉（最新/最旧/标题）、筛选面板（状态/标签/页数/日期）、三档视图密度（舒适/紧凑/列表，localStorage 持久）；阅读器五项增强（←/→/Home/End 键盘翻页、双页模式 + 合并页码、底部缩略图导航条、缩放/平移/双击复位 lightbox、后续 2 页 fetchpriority 预加载 + 长跳二次瞄准）；/stats 统计页（KPI + 存储/标签纯 CSS 条形图）；/favorites 本地收藏与历史（IndexedDB，画廊卡片与阅读页心形切换，nodes(ids) 批量取数，历史 200 条上限/可清除）。**后续补全（2026-12-13）**：移除 SSR 残留逻辑；页面根容器显式 bg-background/text-foreground；导航栏加 Tags 入口 + 移动端左侧 Sheet 抽屉（桌面内联导航 md 以下隐藏）；阅读器补齐横读方向（美漫 LTR / 日漫 RTL，元素级横向虚拟滚动 + 方向感知键盘/快捷键）；lightbox 支持越过已加载窗口自动 loadNext(10) + 手动"加载接下来 10 页"按钮 + 后续 3 页隐藏预加载。搜索增强、标签云/共现、随机漫步已于 M5 收尾（见下）。

| 功能 | 说明 | 依赖 |
|---|---|---|
| 画廊排序/筛选 | ✅ 已完成：排序下拉（最新/最旧/标题，走 `sortBy`）+ 状态/标签/页数/日期筛选面板 | P2 过滤参数 |
| 视图密度 | ✅ 已完成：舒适/紧凑/列表三档切换，localStorage 持久；密度切换时 virtualizer 重測 | 纯前端 |
| 阅读器 · 缩放 | ✅ 已完成：点击进 lightbox，滚轮缩放/拖拽平移/双击复位，Esc/←→ 关闭与翻页 | 纯前端 |
| 阅读器 · 键盘 | ✅ 已完成：←/→ 翻页（双页模式跨跨页）、Home/End、Esc 关闭 lightbox；输入框聚焦时跳过 | 纯前端 |
| 阅读器 · 导航条 | ✅ 已完成：底部缩略图条（Images 开关）+ 当前页高亮 + 点击跳转；行高动态測量下长跳二次瞄準收敛 | 纯前端 |
| 阅读器 · 预加载 | ✅ 已完成：后续 2 页 eager + fetchpriority=high | 纯前端 |
| 阅读器 · 双页模式 | ✅ 已完成：竖读双页（BookOpen 开关，存入 layoutConfig），合并页码（3-4/52）、进度恢复跨页感知 | 纯前端 |
| 搜索增强 | ✅ 已完成：标签组合过滤（AND 语义 `tagIds`）、搜索历史（localStorage，上限 12 条）、命中高亮 | P2 `tagIds` |
| 标签浏览 | ✅ 已完成：使用量/名称排序切换、标签云视图（字号按 sqrt 比例）、共现"相关标签"推荐（`Tag.relatedTags` + 根级 `relatedTags(tagId)`） | `tag.albumCount`；共现查询 |
| 随机漫步 | ✅ 已完成：阅读页 Dice 按钮"Another one"+ `r` 快捷键链式随机跳转；`randomAlbum` 新增 additive `excludeIds` 参数，永不落回当前专辑 | 已有 API |
| 收藏/历史 | ✅ 已完成：IndexedDB 本地收藏夹 + 最近浏览（200 条上限，可清除），无后端依赖 | 纯前端 |
| 统计页 | ✅ 已完成：stats API KPI + 存储组成/Top 标签纯 CSS 条形图 | P1 `stats` |

### 3.2 管理功能（M2 为主）

| 功能 | 说明 | 依赖 |
|---|---|---|
| 批量操作 | 画廊多选（复选）→ 批量打标/移除标签/删除/重新入队；确认对话框 + 结果汇总 toast | P1 batch mutations |
| 任务中心独立页 | `/tasks`：活动任务（重试/取消）+ 历史记录（持久化后重启可见）+ 清理已完成（`cleanupCompleted` 已有） | P1 任务管理 |
| 元数据编辑器 | ✅ 已完成（2026-12-13）：Album 类型暴露全部 ComicInfo 字段（additive）；AlbumEditSidebar 内置分组表单（Series/Credits/Publication/Content + B&W 开关 + Summary/Notes 文本域），保存走 `updateAlbum` 全字段（空串转 null） | 已有 API |
| 批量导入 | ✅ 已完成（M2）：`/import` URL 列表 → `addAlbums` + subscription 进度 | P1 `addAlbums` |
| 重复处理 | ✅ 已完成（M2）：`/duplicates` + `duplicateAlbums` | P1 重复检测 |
| 设置页 | ✅ 已完成（2026-12-13）：`/settings` 主题（light/dark/system）、默认阅读方向（条漫/美漫 LTR/日漫 RTL）、Admin Token（localStorage，自动附加 X-Admin-Token 头，UNAUTHORIZED 时节流 toast 提示） | 纯前端 + 认证 |
| 资源体检 | ✅ 已完成（2026-12-13）：`/health` 页 + `integrityReport` query（missing/corrupt/unverified 逐图 hash 校验）+ `repairAlbumIntegrity` mutation（重置状态并入队 IMAGE_DOWNLOAD）；下载写 `.sha256` sidecar | P0 任务持久化 |

### 3.3 路由演进

| 路由 | 现状 | 计划 |
|---|---|---|
| `/` | 画廊 | + 排序/筛选/多选/密度 |
| `/search` | 搜索 | + 组合过滤/历史 |
| `/album/$id` | 阅读 | + lightbox/键盘/缩略图条/预加载/双页 |
| `/tag/$id` | 标签图集 | + 排序 |
| `/tags` | 标签管理 | + 使用量视图 |
| `/tasks` | （Header 面板） | 独立页：活动 + 历史 |
| `/import` | — | 批量导入 |
| `/stats` | — | 统计 |
| `/settings` | — | 设置 |

新页面沿用既有文件路由与组件共置约定；纯 CSR 下数据获取直接用客户端 Relay hooks（`useLazyLoadQuery` / `useFragment`），无服务端边界与 `'use client'` 标记，加载态用 Suspense/skeleton 即可（`web/agent.md` 的 SSR 约定随迁移 Phase 3 更新）。

---

## 4. 里程碑与排期

| 里程碑 | 内容 | 前置 | 预估 | 验收 |
|---|---|---|---|---|
| M0 迁移 | monorepo 合仓（见 migration-plan.md） | — | 4–5d | 双端在 monorepo 下可开发、可构建 |
| M1 后端重构 | 2.2 Step 1 + P0 清单 | M0 | 3–4d | API 冻结（schema 导出一致）、任务持久化、测试基线绿 |
| M2 管理核心 | 后端 P1 + 前端 3.2 | M1 | 4–5d | 批量/导入/任务管理全链路可用 |
| M3 浏览体验 | 后端 P2 过滤 + 前端 3.1 | M1 | 5–6d | 阅读器与画廊增强上线 |
| M4 进阶 | 认证、OPDS、定时、图片 hash | M2/M3 | 3–4d | 管理面启用 token 保护 |
| M5 收尾增强 | AlbumStatus、搜索/标签/随机漫步、OPDS 目录导航 | M3/M4 | 2d | 遗留项清零（定时/内容级去重经决策不做） |

> **M4 执行状态（2026-12-13）**：✅ 认证（`auth.admin_token` 可配置、空值关闭；HTTP handler 注入 `AdminAuth`，17 个 mutation resolver 统一 `AdminAuth::require`，错误码 UNAUTHORIZED；query/subscription 保持公开）、✅ 图片 hash（下载写 `.sha256` sidecar + 体检/修复链路，见 3.2）、✅ 设置页与元数据编辑器（见 3.2）。未做并归 M5 遗留：AlbumStatus 枚举（3.x P2）、OPDS 增强、定时任务调度。顺带修复两个存量 bug：DataLoader 跨请求缓存导致写后读陈旧（改 per-request loader）、`updateAlbum` 的 `page_count` 类型不匹配。

> **M5 收尾增强执行状态（2026-12-13）**：✅ AlbumStatus 语义枚举（`status` 原字段保留，并行新增枚举）、✅ 搜索增强（标签组合过滤 / 搜索历史 / 命中高亮）、✅ 标签浏览增强（使用量排序、标签云、共现推荐）、✅ 随机漫步（`randomAlbum(excludeIds)` additive 参数；阅读页 Dice 按钮 + `r` 快捷键，且排除当前专辑）、✅ OPDS 标签目录导航（v1 `/tags.xml` 导航 feed 带计数；v2 `/tags.json` 分组带 numberOfItems；根 feed 增 Browse by Tag 入口；标签 acquisition URL 不变兼容旧书签）。**经决策不做**：定时任务调度、图片内容级去重（重复检测已由 M2 `/duplicates` 覆盖，保留 URL 级）。

> M2/M3 中纯前端项（阅读器增强等）可在后端开发间隙插入推进；单人开发建议整体按序执行。

---

## 5. 关键决策与风险

**决策建议**

| 决策点 | 建议 | 备注 |
|---|---|---|
| 批量删除是否软删除 | 先硬删除 + 二次确认（数据可从 telegra.ph 重抓兜底） | 需要回收站时再引入 `deleted_at` |
| 任务持久化表结构 | 复用 `entity/task.rs` + 新增 `retry_count` / `failed_reason` 列 | 迁移脚本随 `telegrab-db/migrations` |
| 认证方案 | 单管理 token（header），不做用户体系 | 自托管单用户场景够用 |
| 统计图表 | 纯 CSS/SVG 条形，不引图表库 | 保持 bundle 体积小 |
| REST 收敛 | CRUD 下线前保留一个版本观察 | health / resource / opds 长期保留 |

**风险与缓解**

| 风险 | 缓解 |
|---|---|
| 重构引入行为回归 | M1 冻结 API + schema 导出 diff + 重构前后冒烟对照（tasks/albums 行为一致） |
| 任务持久化改变队列语义 | "PROCESSING 重启复位为 PENDING + 幂等跳过"写入文档与测试 |
| schema 漂移导致 relay 编译失败 | 同步脚本 + CI 校验（M1 建立） |
| 批量操作误伤 | 二次确认 + 结果回执 + 可重抓兜底 |
| M1 与业务开发冲突 | 迁移与重构期冻结功能（见 migration-plan 约束） |

> AI生成
