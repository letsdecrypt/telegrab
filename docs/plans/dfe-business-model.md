# DFE 业务建模文档

> **实施状态（2026-12-28）**：本文档描述的 DFE 分层、9 个业务流程、album 状态机、双分页（`albums` 游标 + `albumList` offset）、OPDS `status >= 2`、缓存与 worker 改进均已实现；文中的“新增/待迁移/当前缺失”等表述属于设计阶段上下文，实现结果见 `design-decisions.md` §5。
>
> 本文档定义 telegrab 系统的业务流程模型，作为 DFE（Domain–Flow–Effects）架构改造的业务基础。
> 代码重组前必须基于本文档确认流程边界，避免“换个目录放混乱”。
>
> 配套文档：`dfe-naming-conventions.md`、`dfe-test-plan.md`、`dfe-frontend-plan.md`、
> `infrastructure-improvements.md`、`worker-improvements.md`、`dfe-cache-plan.md`、
> `design-decisions.md`（设计取舍与旧版差异）。

## 0. DFE 架构参考

DFE（Domain–Flow–Effects）是 Rust 后端服务架构提案，核心原则：**架构应顺应语言，而非与之对抗**。

- 宣言与指南：[https://dfe.gnbit.com/en/manifest/](https://dfe.gnbit.com/en/manifest/)
- 源码与示例：[https://github.com/benjamingb/dfe](https://github.com/benjamingb/dfe)

四层职责（以官方 manifesto 为准）：

| 层 | 职责 | 禁止事项 |
|---|---|---|
| `domain/` | 纯代码中的数据模型、状态、业务规则 | 不得依赖数据库、网络、文件系统、缓存、GraphQL、sqlx |
| `flows/` | 通过 `fx/db/` 查询所需数据，应用 domain 规则，返回结果或**执行计划** | **不持久化、不抓取/下载/打包、不写缓存、不入队任务、不发事件** |
| `fx/` | 实现与外部世界的基础交互（数据库读写、HTTP、文件系统、缓存、外部服务），使用 domain 类型，不依赖 flows | 不依赖 `flows/` 和 `api/` |
| `api/` | 系统入口与编排：接收请求/命令，开事务，调用 flow 计算决策，通过 `fx/db/` 持久化，协调提交后动作（缓存失效、事件、通知、入队下一阶段任务） | 不把业务规则写进 handler/resolver |

> `api/` 不限于 HTTP/gRPC/REST——可以是 GraphQL resolver、OPDS handler、**队列消费者（worker）**、CLI 命令、定时任务。
> 因此 `telegrab-task` 中的 worker 代码属于 **api/worker 适配层**：它读取/外部抓取/持久化/发事件/失效缓存，但通过调用 flows 获取业务决策，通过 fx 完成具体操作。

**事务与缓存约定**：
- 写操作由 api/worker 持有事务边界，提交成功后才执行缓存失效、事件广播、下一阶段任务入队。
- 缓存是可选的 FX 能力，只由 api/worker 在查询/提交后动作中使用；flow 不感知缓存存在。

## 1. 系统定位

抓取 telegra.ph 页面图片并归档为 CBZ 的自托管图集管理系统。

- **Web 在线浏览**：React SPA（Vite + Relay + TanStack Router），虚拟化阅读器，懒加载图片
- **CBZ 阅读器浏览**：Komga 兼容，含 ComicInfo.xml
- **OPDS 阅读器浏览**：独立 feed，只展示完整图集（status >= 2）

## 2. 核心业务概念

| 概念 | 说明 | 数据库实体 | 备注 |
|---|---|---|---|
| **Album** | 一本漫画/图集 | `album`（原 `doc`，迁移已完成） | 代码、DB、GraphQL 统一为 album |
| **Pic** | Album 下的单张图片 | `pic`（`album_id` 列） | 有 URL、seq、status（0=未下载, 1=已下载, 2=错误） |
| **Tag** | 用户自定义分类标签 | `tag` / `album_tag` | Album 的附属属性，多对多 |
| **Task** | 任务队列中的执行单元 | `task` | 异步操作载体，持久化于 DB + 内存队列 |

**关系**：

```
Album 1───* Pic
Album *───* Tag（通过 album_tag 关联表）
Task ──→ Album / Pic（描述任务执行对象）
```

### 2.1 Album 状态机

当前数据库注释定义 `album.status` 为 0..3，**不可把 status=2 当作唯一“完整”状态**：

| 值 | 语义 | 写入位置 |
|---|---|---|
| `0` | imported：仅导入 URL，未解析 | 流程 1a 创建空白记录 |
| `1` | parsed / processing：已解析标题与图片列表 | 流程 1b 保存解析结果 |
| `2` | pics downloaded：所有图片已下载 | 流程 2a 下载完成 / 流程 3 最后一张图片下载完成 |
| `3` | cbz linked：CBZ 已生成并关联 | 流程 2b 打包归档完成 |

- `AlbumStatus::from_raw`：`0 => Imported`，`1 => Processing`，`>= 2 => Complete`。
- 判断“完整图集”统一使用语义 `AlbumStatus::Complete`（或 SQL `status >= 2`），不要硬编码 `status = 2`。
- 状态只允许前进或经明确重置（修复/重新解析）转换；转换规则集中在 `domain/album_rules.rs` / `task_rules.rs`。

### 2.2 TaskType 名称映射

文档中统一使用下表两列名称，避免内部 Rust 名与 GraphQL 枚举名混用：

| 内部 Rust `TaskType` | GraphQL `TaskType` | 业务语义 | 主要流程 |
|---|---|---|---|
| `HtmlParse { id }` | `ALBUM_PARSE` | 解析单个 Album | 1b（导入后自动入队） |
| `HtmlParseAll` | `HTML_PARSE_ALL` | 批量解析所有未解析 Album | 1b（手动批量触发） |
| `DocDownload { id }` | `ALBUM_DOWNLOAD` | 下载 Album 的全部图片 | 2a |
| `CbzArchive { id }` | `CBZ_ARCHIVE` | 打包 CBZ 并关联 | 2b |
| `PicDownload { id }` | `IMAGE_DOWNLOAD` | 下载单张图片 | 3（懒加载）、1b（封面） |
| `ScanDir` | `SCAN_DIR` | 扫描 CBZ 目录 | 维护任务 |
| `RemoveCbz { id }` | `REMOVE_CBZ` | 删除磁盘 CBZ 并解除关联 | 管理任务 |
| `FSCbzAdded { path }` | `FS_CBZ_ADDED` | 文件系统监控新增 CBZ | watcher |
| `FSCbzRemoved { path }` | `FS_CBZ_REMOVED` | 文件系统监控移除 CBZ | watcher |

## 3. 业务流程模型

共 9 个业务流程（其中流程 2 分为 2a/2b 两个异步阶段；流程 7 同时嵌入下载校验并提供显式完整性 API）。

### 流程总览

| # | 流程 | 触发 | 同步/异步 | domain 规则 | flow 编排（只读/计划） | api/worker 保存与副作用 |
|---|---|---|---|---|---|---|
| 1a | 导入图集 | 用户输入 URL / 批量导入 | 同步 | 幂等判断、URL 校验 | 读取已有 → 判断 → 返回 `ImportDecision` | 事务插入空白 Album → 入队 `HtmlParse` → 失效缓存 |
| 1b | 解析图集 | 导入后自动入队 / 批量解析 | 异步 | HTML 解析规则 | 由 api/worker 传入 HTML 与 Album → 解析规则 → 返回 `ParsePlan` | Worker 事务保存 title + status=1 + pics → 入队封面 `PicDownload` → 失效缓存 |
| 2a | 下载图片 | 用户触发下载 / 流程链 | 异步 | 重复图片判断、文件命名 | 读取 Album+Pics → 判断缺失/重复 → 返回 `DownloadPlan` | Worker 下载图片 + hash sidecar → 更新 pic status=1 / album status=2 → 失效缓存 → 入队 `CbzArchive` |
| 2b | CBZ 归档 | 下载完成后自动入队 | 异步 | CBZ 命名、ComicInfo 规则 | 读取 Album+Pics → 生成 `ArchivePlan { filename, comic_info }` | Worker 写临时 CBZ 后原子 rename → 事务保存 cbz + album status=3 → 失效缓存 |
| 3 | 懒加载下载 | web 客户端滚动 | 异步 | 无（客户端决定页码） | 不经过 flow | GraphQL `enqueueTask(input:{id})` → 入队 `PicDownload` → worker 下载单图 → 更新 pic/album → 失效缓存 |
| 4 | 标签管理 | 用户操作 | 同步 | 标签关联规则、相关标签计算 | 读取标签/关联 → 应用规则 → 返回查询结果或变更计划 | GraphQL mutation → 事务保存 → 失效标签/图集缓存 |
| 5 | 图集浏览（用户） | 用户浏览 | 同步 | 排序解析、分页规范化、游标分页 | 不经过 flow（纯技术读） | GraphQL `albums` query → domain 参数 → fx/db（可经缓存）→ Relay Connection |
| 5b | 图集管理列表（管理员） | 管理员浏览 | 同步 | 排序解析、offset 分页规范化 | 不经过 flow（纯技术读） | GraphQL `albumList` query（新增）→ fx/db（可经缓存）→ `AlbumSearchResult` |
| 6 | 任务管理 | 用户查看/清理/取消/重试 | 同步读 + 队列操作 | 任务状态转换 | 读取任务 → 校验转换 → 返回 `TaskAction` | GraphQL query/mutation → task runtime 更新队列/DB → 广播事件（任务状态不做长缓存） |
| 7 | 完整性检查 | 下载时嵌入 + 用户显式检查/修复 | 同步/异步 | 重复图片判断、hash 校验分类 | 读取 Album/Pics/文件状态 → 返回 `IntegrityReport` | 下载时嵌入 worker；另有 GraphQL `integrityReport` / `repairAlbumIntegrity` → 必要时重新入队下载 |
| 8 | OPDS Feed | OPDS 阅读器请求 | 同步 | 无（只展示完整图集） | 不经过 flow（独立投影） | OPDS handler → fx/db 查询 `status >= 2` → 生成 XML（可经短 TTL 缓存） |

### 流程 1a：导入图集（同步）

**用户意图**：“把这个 telegra.ph 链接收藏下来”

**输入**：URL（单个或批量）

**输出**：Album（空白记录，status=0）

**domain 规则**（`domain/album_rules.rs`）：
- `validate_telegra_url(url) -> Result<(), DomainError>` — URL 格式校验
- `is_duplicate_url(url, existing: Option<&str>) -> bool` — 幂等判断

**flow 编排**（只读 + 决策，不写库）：
```
flows::album_flow::import_album(pool, url) -> FlowResult<ImportDecision>
  ├─ fx::db::album::find_album_by_url(pool, url)       // 只读
  ├─ domain::album_rules::validate_telegra_url(url)     // 规则
  ├─ domain::album_rules::is_duplicate_url(...)         // 规则
  └─ 返回 Existing(album) 或 Create { url }
```

**api 编排与保存**（GraphQL resolver）：
```
GraphQL mutation addAlbum(input: CreateAlbumInput!) / addAlbums(urls, enqueue)
  ├─ 调 flows::album_flow::import_album(...)
  ├─ 若为 Create：事务内 fx::db::album::insert_album(pool, url)
  │    └─ 捕获唯一键冲突（并发导入）→ 回读已有 Album，duplicated=true
  ├─ 提交事务
  ├─ 若新增且需要解析：入队 TaskType::HtmlParse { id }（批量用 addAlbums 的 enqueue 参数）
  ├─ 失效缓存：album:list / album:stats / opds
  └─ 返回 CreateAlbumPayload { album, duplicated } / AddAlbumsPayload
```

**关键设计**：
- 同步部分只做幂等检查 + 创建空白记录，不抓取 HTML。
- 解析（流程 1b）在导入后自动入队 `ALBUM_PARSE`（`HtmlParse`），通过 GraphQL subscription `events` 通知进度。
- 批量导入时前端需要“成功 X 条 / 失败 Y 条”反馈（`AddAlbumsPayload { added, duplicated, errors }`）。
- 并发导入同一 URL 由数据库 `UNIQUE(url)` + 冲突回读兜底，不能仅依赖先查后插。

---

### 流程 1b：解析图集（异步）

**触发**：流程 1a 完成后自动入队 `HtmlParse`（GraphQL `ALBUM_PARSE`）；手动批量触发 `HtmlParseAll`

**输入**：album_id（解析需要 HTML）

**输出**：解析后的 Album（title + pic 记录）

**domain 规则**（`domain/album_rules.rs`）：
- `parse_telegra_html(html) -> Result<ParsedAlbum { title, cover_url, pic_urls, page_date }, DomainError>` — 纯 HTML 解析规则

**flow 编排**：
```
flows::parse_flow::parse_album(album: &Album, html: &str) -> FlowResult<ParsePlan>
  ├─ domain::album_rules::parse_telegra_html(html)
  ├─ 生成标题、page_date、page_count、pic 草稿列表
  └─ 返回 ParsePlan（不写库、不下载、不入队）
```

**api/worker 编排与保存**：
```
Worker（api/worker 适配层）处理 HtmlParse / HtmlParseAll：
  ├─ fx::db::album::find_album_by_id(pool, id)           // 读取
  ├─ 若 status==1 且已解析：幂等直接返回
  ├─ fx::fetch::grab_page(&album.url)                    // 外部抓取
  ├─ flows::parse_flow::parse_album(&album, &html)       // flow 决策
  ├─ 事务内 fx::db::album::save_parsed_album(pool, id, plan)
  │    ├─ 更新 album title / page_date / page_count / status=1
  │    └─ 批量插入 pic 记录（status=0）
  ├─ 提交事务
  ├─ 入队封面下载 TaskType::PicDownload
  ├─ 失效缓存：album:{id} / album:list / album:stats / opds
  └─ 广播任务事件
```

**关键设计**：
- 单个导入用 `HtmlParse`（GraphQL `ALBUM_PARSE`），手动批量用 `HtmlParseAll`（GraphQL `HTML_PARSE_ALL`），二者复用同一个 `parse_album` flow。
- 解析后自动入队封面下载（`PicDownload`）。
- `parse_telegra_html` 不访问网络/文件，可在 domain 单测中直接喂 fixture HTML。

---

### 流程 2：下载归档（异步，分 2a / 2b 两阶段）

现有任务模型将下载与 CBZ 打包拆为两个 TaskType，方案保留这一拆分并在流程建模中显式描述。

#### 流程 2a：下载图片（`DocDownload` / `ALBUM_DOWNLOAD`）

**用户意图**：“把这本漫画完整下载下来”

**domain 规则**（`domain/download_rules.rs`）：
- `is_duplicate_image(url, existing_files: &[ExistingFile]) -> bool` / `plan_download(...)` — 文件已存在则跳过
- 文件命名规则（与 `util::format_page_filename` 一致）

**flow 编排**：
```
flows::download_flow::plan_download(album, pics, existing_files) -> FlowResult<DownloadPlan>
  ├─ 过滤 pic.status != 0（已下载跳过）
  ├─ domain::download_rules::is_duplicate_image(...)       // 已有文件跳过
  └─ 返回待下载列表 / 已存在列表（不下载、不写库）
```

**api/worker 编排与保存**：
```
Worker 处理 DocDownload：
  ├─ 读取 album + pics，扫描目录得到 existing_files
  ├─ flows::download_flow::plan_download(...)
  ├─ 对每个待下载 pic：fx::fetch::download_file（临时文件 + 原子 rename）
  │    ├─ 写 content hash sidecar
  │    └─ 更新 pic status=1（事务/批量）
  ├─ 若已无 status=0 的 pic 且 album.status < 2：更新 album status=2（不降级已为 3 的归档状态）
  ├─ 提交事务
  ├─ 失效缓存：album:{id} / album:list / album:stats / opds
  ├─ 若需要归档：入队 TaskType::CbzArchive
  └─ 广播任务进度/事件
```

#### 流程 2b：CBZ 归档（`CbzArchive` / `CBZ_ARCHIVE`）

**domain 规则**：
- `build_cbz_filename(album) -> String` — CBZ 命名规则
- ComicInfo 映射规则（纯函数）

**flow 编排**：
```
flows::download_flow::archive_album(album: &Album, pics: &[Pic]) -> FlowResult<ArchivePlan>
  ├─ domain::download_rules::build_cbz_filename(album)
  ├─ 生成 ComicInfo 数据
  └─ 返回 ArchivePlan { filename, comic_info }（不写文件、不写库）
```

**api/worker 保存**：
```
Worker 处理 CbzArchive：
  ├─ 读取 album + pics
  ├─ flows::download_flow::archive_album(...)
  ├─ fx::archive::create_cbz_atomic(album, pics, plan)   // 写 .tmp 后 rename，内含 ComicInfo.xml
  ├─ 事务内更新/插入 cbz 记录 + album status=3
  ├─ 提交事务
  ├─ 失效缓存：album:{id} / album:list / album:stats / opds
  └─ 广播任务事件
```

**GraphQL mutation（用户入口）**：
- `enqueueAlbums(ids)`：根据 Album 当前状态决定入队 `HtmlParse` / `DocDownload` / `CbzArchive`。
- `enqueueTask(input:{id})`：按 Global ID 类型入队对应任务（Album → `HtmlParse`；Image → `PicDownload`）；**没有 `archiveAlbum` mutation**。
- 进度订阅的 GraphQL 字段名是 `events: TaskEvent!`（不是旧文档写的 `taskEvents`）。

**关键设计**：
- Worker 调 flow 获取计划，worker 自己持有事务边界与副作用（属于 api/worker 适配层）。
- 完整性检查（流程 7）嵌入下载环节：下载前校验已有文件 hash sidecar，损坏/缺失则重新下载。

---

### 流程 3：懒加载下载（异步）

**触发**：web 客户端阅读时，对 status=0 的图片调用 `enqueueTask(input:{id: ImageGlobalId})`

**用户意图**：（无直接意图，阅读时自动触发）

**输入**：pic_id（GraphQL 传 Global ID）

**输出**：无（异步，通过 subscription `events` 通知）

**domain 规则**：**无** — 客户端决定下载哪些页

**flow 编排**：**无** — 直接入队，worker 执行

**api/worker 编排与保存**：
```
GraphQL mutation enqueueTask(input: {id})    // 只有 id，没有 taskType 字段
  ├─ 解析 Global ID 类型（Image → PicDownload；Album → HtmlParse）
  ├─ 入队前去重：同类型同目标 pending/active 已存在则返回已有 task
  ├─ 创建并持久化 task 记录
  └─ 返回 task

Worker 处理 PicDownload：
  ├─ 读取 pic + album，准备工作目录
  ├─ 文件已存在：跳过并确保 pic status=1
  ├─ 否则 fx::fetch::download_file（临时文件 + 原子 rename）
  ├─ 写 content hash sidecar
  ├─ 事务更新 pic status=1；若该 album 无 status=0 图片且 album.status < 2 则 album status=2
  ├─ 提交事务
  ├─ 失效缓存：album:{album_id} / album:list / album:stats / opds
  └─ 广播任务进度/事件
```

**关键设计**：
- 客户端通过 `useDownloadStore` 做前端去重，服务端仍必须去重（防止 API 直接调用绕过前端）。
- 服务端不需要计算“附近页”——客户端直接传 pic Global ID。
- OPDS 阅读器不使用此流程（只展示完整图集）。

---

### 流程 4：标签管理（同步）

**用户意图**：“给这本漫画加标签 / 按标签筛选 / 查看相关标签”

**输入/输出**：按操作类型分

| 操作 | GraphQL 操作 | 输入 | 输出 |
|---|---|---|---|
| 创建标签 | `createTag` | `CreateTagInput` | Tag |
| 修改/删除标签 | `updateTag` / `deleteTag` | tag id / input | Tag / 结果 |
| 关联/解除标签 | `addTagToAlbum` / `removeTagFromAlbum` | albumId, tagId（Global ID） | Tag / 结果 |
| 批量打标签 | `batchAddTagsToAlbum` / `batchTagAlbums` | album/tag Global ID 列表 | 批量结果 |
| 按标签筛选图集 | `albumsByTag` / `albums(tagIds)` | tagIds | 连接/列表 |
| 查看相关标签 | `relatedTags` / `suggestTags` | tag_id / 标题文本 | `[Tag!]!` / 建议 |

**domain 规则**（`domain/tag_rules.rs`）：
- 标签关联规则（多对多、去重、空名称校验）
- 相关标签计算（共现 tag，按共享 album 数排序，纯函数输入共现计数）

**flow 编排**（只读 + 规则）：
```
flows::tag_flow::manage_tags(pool, op, input) -> FlowResult<TagResult>
  ├─ fx::db::tag::find_tag_by_id / find_tag_by_name / find_all_tags_with_count ...
  ├─ domain::tag_rules::compute_related(...)
  └─ 返回查询结果或变更计划
```

**api 编排与保存**：
```
GraphQL mutation createTag / updateTag / deleteTag / addTagToAlbum / removeTagFromAlbum / batch*
  ├─ 调 flow 获取校验/计划
  ├─ 事务内 fx::db::tag::insert_tag / associate_tag_to_album / dissociate_tag_from_album ...
  ├─ 提交事务
  └─ 失效缓存：tag 列表/相关标签 + album 列表/详情（涉及图集时）
```

---

### 流程 5：图集浏览（同步，纯技术读）

**用户意图**：“浏览我的图集库 / 查看某本图集的详情”

**输入**：分页参数（Relay cursor: after/before/first/last）+ 过滤条件 `title/status/tagIds/dateFrom/dateTo/minCount/maxCount/sortBy/order`

**输出**：分页的 Album Connection / Album 详情

**domain 规则**（`domain/pagination.rs`）：
- `resolve_sort(sort_by: AlbumSortBy, order: SortOrder) -> SortSpec` — 排序解析（纯函数，含 `PageDate`）
- `build_cursor_pagination(...)` — 游标分页计算（纯函数）
- `normalize_pagination(page, page_size) -> PageWindow { limit, offset }` — 仅 offset 分页复用

**flow 编排**：**不经过 flow** — 纯技术读

**api 编排**：
```
GraphQL query albums(after, before, first, last, order, title, status, tagIds, dateFrom, dateTo, minCount, maxCount, sortBy)
  ├─ domain::pagination::resolve_sort(...)
  ├─ domain::pagination::build_cursor_pagination(...)
  ├─ 缓存读取（可选，api 层 cache-aside）：命中直接返回
  ├─ fx::db::album::find_albums_filtered / find_by_cursor / count_albums_filtered
  └─ 返回 Relay Connection（并回填缓存）
```

**关键设计**：
- 用户阅读界面用游标分页（Relay Connection），**保留**；不因为管理员列表采用 offset 就删除游标分页。
- 当前 `albums` query 的 legacy id-seek path 与过滤后的 offset path 语义混用，需在迁移中统一为“cursor = 行偏移量”或保持同一语义（单独 RFC，不混入 worker 改进）。

---

### 流程 5b：图集管理列表（同步，纯技术读）

**用户意图**：“管理员浏览所有图集，支持 offset 分页”

**输入**：page, pageSize, status?, tagIds?, sortBy?, order?

**输出**：AlbumSearchResult { albums, total, page, page_size, total_pages }

**domain 规则**：
- `resolve_sort(sort_by, order) -> SortSpec` — 复用流程 5
- `normalize_pagination(page, page_size) -> PageWindow { limit, offset }` — 复用流程 5

**flow 编排**：**不经过 flow** — 纯技术读

**api 编排**：
```
GraphQL query albumList(page, pageSize, status, tagIds, sortBy, order)  // 新增
  ├─ domain::pagination::normalize_pagination(...)
  ├─ 缓存读取（可选，api 层 cache-aside）
  ├─ fx::db::album::find_albums_filtered(pool, filter, &sort, limit, offset)
  ├─ fx::db::album::count_albums_filtered(pool, filter)
  └─ 返回 AlbumSearchResult
```

**关键设计**：
- **新增 API**，当前缺失（`albumSearch` 需要 keyword，空 keyword 返回空结果）。
- 复用现有 `find_albums_filtered` / `count_albums_filtered` fx 函数（迁移后名称）。
- 复用现有 `AlbumSearchResult` 类型。
- 管理员界面专用，不需要 keyword；与流程 5 的游标分页并存。

---

### 流程 6：任务管理（同步读 + 队列操作）

**用户意图**：“查看最近任务 / 清理已完成任务 / 重试失败任务 / 取消排队任务”

**输入/输出**：按操作类型分

| 操作 | GraphQL 操作 | 输入 | 输出 | 同步/异步 |
|---|---|---|---|---|
| 查看任务列表 | `tasks` | 无（当前全量；分页为可选增强） | `Vec<Task>` | 同步 |
| 查看活跃任务 | `activeTasks` | 无 | `Vec<ActiveTask>` | 同步 |
| 清理已完成任务 | `cleanupCompleted(input:{keepRecent})` | keep_recent | removed_count/remaining_completed | 同步内存/DB 清理 |
| 重试失败/取消任务 | `retryTask(input:{taskId})` | task_id | task | 同步入队 |
| 取消排队任务 | `cancelTask(input:{taskId})` | task_id | task | 同步（仅 Pending 可取消） |

**domain 规则**（`domain/task_rules.rs`）：
- `can_transition(task_status, action) -> bool` — 任务状态转换规则（Pending→Cancelled、Failed/Cancelled→Pending 等）
- `can_auto_retry(retry_count, max_retries) -> bool`

**flow 编排**：
```
flows::task_flow::manage_tasks(pool, op, input) -> FlowResult<TaskDecision>
  ├─ fx::db::task::find_by_id / find_page  // 读取（如需要持久化历史）
  ├─ domain::task_rules::can_transition(...)
  └─ 返回任务决策/查询结果（不直接改队列）
```

**api/task runtime 编排**：
```
GraphQL query tasks / activeTasks → 直接调 fx/QueueState（纯技术读，不缓存）
GraphQL mutation cleanupCompleted / retryTask / cancelTask
  → 校验状态转换 → QueueState 操作（内存 + DB 持久化）→ 广播 events
```

**关键设计**：
- `tasks` 目前无分页参数；若增加分页应作为独立 GraphQL 变更并同步前端。
- 新增自动重试/死信状态（见 `worker-improvements.md`）时需同步更新 `TaskStatus` enum、DB 状态字符串、前端 store 与 schema sync。

---

### 流程 7：完整性检查（嵌入流程 2 + 显式 API）

**触发**：流程 2a 下载/流程 3 懒加载时自动检查；用户调用 `integrityReport` 查询或 `repairAlbumIntegrity` 修复

**domain 规则**（`domain/download_rules.rs`）：
- 文件状态分类：`Missing / Verified / Unverified / Corrupt` 判定规则
- 重复图片判断规则

**flow 编排**：
```
flows::download_flow::check_integrity(album, pics, file_states) -> FlowResult<IntegrityReport>
  └─ 汇总缺失/损坏/未验证/重复项（纯计算）
```

**api/worker 编排**：
- 下载环节：worker 在下载前调用 fx/archive 检查已有文件与 hash sidecar，损坏/缺失则加入待下载计划。
- `GraphQL query integrityReport`：api 调 fx 读取文件状态 → flow 计算 → 返回报告（不缓存或短 TTL，可由 api 决定）。
- `GraphQL mutation repairAlbumIntegrity`：api 根据报告失效/删除损坏记录或入队 `PicDownload`/`DocDownload`，提交后失效 album/列表/OPDS 缓存。
- 命名约定中的 `integrity_query.rs` 保留在 api/schema 下，不再声称流程 7 “只有嵌入 worker 没有 API”。

---

### 流程 8：OPDS Feed（同步，独立投影）

**触发**：OPDS 阅读器请求 feed

**用户意图**：（OPDS 阅读器自动请求）

**输入**：feed 类型（出版物/图集/标签/搜索）

**输出**：OPDS XML / JSON

**domain 规则**：**无** — 只展示完整图集（status 过滤是查询条件，语义为 `status >= 2`）

**flow 编排**：**不经过 flow**

**api 编排与保存**：
```
OPDS handler → fx::db::album::find_albums_filtered(pool, filter{status >= 2}, sort, limit, offset)
  ├─ 只查询 status >= 2（Complete）的图集（2=pics downloaded, 3=cbz linked）
  ├─ 生成 OPDS XML（或 v2 JSON）
  ├─ 可选短 TTL 缓存（OPDS feed 缓存，见 dfe-cache-plan.md）
  └─ 返回响应
```

**关键设计**：
- 独立流程，不经过 GraphQL，不经过 flow。
- 现有 `telegrab-db/src/opds.rs` 查询**没有** status 过滤，属于需要新增/修正的行为，不是“复用现有”。
- 复用 `controller/opds/` 输出结构，但数据库查询收归 `fx/db`，删除 `telegrab-db/src/opds.rs` 或将其改为 fx 查询封装。
- OPDS 只展示完整图集（`status >= 2`），不展示未解析/缺页漫画；`status=3` 的已归档图集必须包含在内。

---

## 4. API 表面

### GraphQL（唯一业务 API）

以下以当前 `web/schema.graphql` 为准（不含 Relay 支持字段及内部类型）：

#### Query

| 操作 | 流程 | 说明 |
|---|---|---|
| `albums(after, before, first, last, order, title, status, tagIds, dateFrom, dateTo, minCount, maxCount, sortBy)` | 5 | 游标分页，用户浏览 |
| `album(id: ID!)` | 5 | 图集详情 |
| `albumSearch(keyword, page, pageSize, tagIds)` | 5 | offset 分页，需 keyword |
| `albumList(page, pageSize, status, tagIds, sortBy, order)` | **5b（新增）** | offset 分页，不需要 keyword |
| `image(id)` | 5 | 图片详情 |
| `randomAlbum(excludeIds)` | 5 | 随机图集（不缓存或短缓存） |
| `tags` / `tag(id)` / `tagSearch(query)` | 4/5 | 标签查询 |
| `albumsByTag(tagId, ...)` / `relatedTags(tagId, first)` / `suggestTags(title, ...)` | 4/5 | 标签相关 |
| `tasks` / `activeTasks` | 6 | 任务列表/活跃任务（当前 tasks 无分页） |
| `stats` | 5 | 统计 |
| `integrityReport(...)` | 7 | 完整性报告 |
| `node(id)` / `nodes(ids)` | Relay Node 接口 | 实体解析 |

#### Mutation

| 操作 | 流程 | 说明 |
|---|---|---|
| `addAlbum(input: CreateAlbumInput!)` | 1a | 创建/返回已存在 Album（幂等） |
| `addAlbums(urls, enqueue)` | 1a/1b | 批量导入（可选入队解析） |
| `enqueueAlbums(ids)` | 1b/2a/2b | 根据状态批量入队解析/下载/归档 |
| `enqueueTask(input: EnqueueTaskInput!)` | 2a/3/1b | 仅含 `id`（Global ID） |
| `updateAlbum(input)` / `deleteAlbum(input)` / `deleteAlbums(ids)` | 4/5 | 管理操作 |
| `cleanupCompleted(input: CleanUpInput!)` | 6 | 清理已完成任务 |
| `retryTask(input: RetryTaskInput!)` / `cancelTask(input: CancelTaskInput!)` | 6 | 重试/取消 |
| `createTag` / `updateTag` / `deleteTag` | 4 | 标签 CRUD |
| `addTagToAlbum` / `removeTagFromAlbum` | 4 | 单标签关联 |
| `batchAddTagsToAlbum` / `batchTagAlbums` | 4 | 批量标签 |
| `repairAlbumIntegrity(input: RepairAlbumInput!)` | 7 | 完整性修复 |

#### Subscription

| 操作 | 流程 | 说明 |
|---|---|---|
| `events: TaskEvent!` | 2a/2b/3/6 | 任务队列事件（不是 `taskEvents`） |

> 注：若未来改名（如 `addAlbum` → `importAlbum`）需作为独立 GraphQL breaking change 计划，本文档默认保留现状名称。

### REST（保留，仅资源服务）

| 路径 | 用途 | 保留原因 |
|---|---|---|
| `/resource/pic/:id` | 图片文件服务 | 图片二进制流不适合 GraphQL |
| `/resource/cbz/:id` | CBZ 文件下载 | 文件下载不适合 GraphQL |
| `/api/health`（及 `/api/health/ready`、`/api/health/live`） | 健康检查 | 运维探针 |

> 当前业务 REST CRUD 已在 M1 删除，`controller/` 下已无业务 REST handler；原“删除业务 REST”步骤可标记为已完成/无需重复执行。

### OPDS（独立）

| 路径 | 用途 |
|---|---|
| `/opds/v1/*` / `/opds/v2/*` | OPDS feed / OPDS JSON（只展示 `status >= 2`） |

---

## 5. DFE 分层与 crate 映射

### 5.1 crate 布局（方案：保留 model + 拆分 domain/fx/flows/api）

解决旧文档“`telegrab-core/src/{domain,flows,fx}`”与测试方案“独立 `telegrab-domain/fx/flows/api` crate”的冲突，统一采用**独立 crate + 保留 `telegrab-model`**：

| 旧 crate | 新 crate | 职责 | 依赖 |
|---|---|---|---|
| `telegrab-core` 中的纯规则 | `telegrab-domain`（新增） | 纯业务规则、纯数据类型（不依赖 sqlx/async-graphql/reqwest/redis） | 仅纯计算库（regex/scraper/url/time 等，无 I/O） |
| `telegrab-model` | `telegrab-model`（保留） | DB 行实体、DTO、GraphQL 注解类型、serde 类型 | sqlx::FromRow、async-graphql、serde、time、uuid |
| `telegrab-db` + core 的 fetch/archive + 新 cache | `telegrab-fx`（由 `telegrab-db` 重命名扩展） | `fx/db`、`fx/fetch`、`fx/archive`、`fx/cache`（可选） | model、domain（仅使用纯类型时）、sqlx、reqwest、redis（可选） |
| `telegrab-core` 中的业务编排 | `telegrab-flows`（新增） | 流程编排：读 fx/db + 应用 domain + 返回结果/计划 | domain、model、fx |
| `telegrab`（lib + bin） | `telegrab-api`（由 `telegrab` 重命名，二进制仍可名 `telegrab`） | GraphQL schema/resolver、REST assets、OPDS、配置/启动/健康检查/telemetry、缓存读穿与失效编排 | model、domain、fx、flows、task（worker 启动） |
| `telegrab-task` | `telegrab-task`（保留） | 队列、worker、persist、watcher；属于 **api/worker 适配层** | model、domain、fx、flows |
| `telegrabber` | `telegrabber`（保留） | 独立 CLI | model、domain/fx/flows（按需） |

> 旧 6 crate（model/db/core/telegrab/task/telegrabber）经 `db → fx`、`telegrab → api`、撤销 `core` 并新增 `domain`/`flows` 后，实际为 **7 个 workspace crate**（model/domain/fx/flows/api/task/telegrabber）。若希望减少 crate 数量，可接受的最小变体是 `flow` 与 `api` 同 crate，但不得再把 domain 规则放回 `telegrab-core` 与基础设施耦合。**当前已按本表实施。**
> `domain` 不得直接依赖 `telegrab-model`（因为 model 带 sqlx/async-graphql derive）；需要实体数据时使用 domain 自有输入结构/原始字段，由 flow/api 做映射。

### 5.2 模块结构

```
server/
├── migrations/                              ← 统一迁移目录（从 telegrab-db 移出）
└── crates/
    ├── telegrab-domain/
    │   └── src/
    │       ├── album_rules.rs               # URL 校验、幂等判断、HTML 解析规则、状态转换
    │       ├── tag_rules.rs                 # 标签关联规则、相关标签计算
    │       ├── pagination.rs                # SortSpec/SortColumn/PageWindow/游标分页
    │       ├── download_rules.rs            # 重复图片判断、CBZ 命名、ComicInfo 规则
    │       └── task_rules.rs                # 任务状态转换/重试规则
    │
    ├── telegrab-model/                      # entity + dto（sqlx/GraphQL）保持
    │
    ├── telegrab-fx/
    │   └── src/
    │       ├── db/                          # album.rs、pic.rs、tag.rs、cbz.rs、task.rs
    │       ├── fetch/                       # HTTP 抓取、下载、HTML 获取
    │       ├── archive/                     # CBZ 打包、ComicInfo XML、hash sidecar
    │       └── cache/                       # 可选 Garnet/Redis 缓存实现 + Noop 降级
    │
    ├── telegrab-flows/
    │   └── src/
    │       ├── album_flow.rs                # 1a：import_album（只读+决策）
    │       ├── parse_flow.rs                # 1b：parse_album（纯解析计划）
    │       ├── download_flow.rs             # 2a/2b/7：plan_download / archive_album / check_integrity
    │       ├── tag_flow.rs                  # 4：manage_tags
    │       └── task_flow.rs                 # 6：manage_tasks
    │
    ├── telegrab-api/
    │   └── src/
    │       ├── main.rs / startup.rs / state.rs / configuration.rs / telemetry.rs
    │       ├── schema/                      # album_mutation.rs、album_query.rs、album_admin_query.rs...
    │       ├── controller/assets.rs         # REST 图片/CBZ 资源
    │       ├── controller/opds/             # 流程 8：OPDS handler
    │       ├── controller/health_check.rs   # /api/health[/ready|/live]
    │       └── middleware/
    │
    ├── telegrab-task/                       # api/worker 适配层（queue/worker/persist/watcher）
    ├── telegrab-api/tests/                  # api 集成测试
    └── telegrabber/                         # CLI
```

### 5.3 api/schema 文件映射

```
telegrab-api/src/schema/
├── album_mutation.rs      # 1a/4：addAlbum/addAlbums/updateAlbum/deleteAlbum/deleteAlbums
├── album_query.rs         # 5：albums/album/albumSearch/randomAlbum/stats...
├── album_admin_query.rs   # 5b：albumList（新增）
├── download_mutation.rs   # 2a/2b/3：enqueueAlbums/enqueueTask（含任务入队）
├── tag_mutation.rs        # 4：标签 CRUD/批量
├── tag_query.rs           # 4/5：tags/tag/tagSearch/albumsByTag/relatedTags/suggestTags
├── task_query.rs          # 6：tasks/activeTasks
├── task_mutation.rs       # 6：cleanupCompleted/retryTask/cancelTask
├── task_subscription.rs   # 2a/2b/3/6：events
├── image_query.rs         # 5：图片查询
├── node_query.rs          # Relay Node
├── stats_query.rs         # 5：统计
└── integrity_query.rs     # 7：integrityReport/repairAlbumIntegrity
```

## 6. album 命名迁移

### 6.1 DB 迁移（完整 SQL，不只是注释）

采用新迁移文件 `server/migrations/20261228000000_rename_doc_to_album.sql`（不修改已有迁移，sqlx 校验 checksum）：

```sql
-- 001: 表改名（PostgreSQL 自动保持 FK 引用依赖，pic/cbz/album_tag 的 FK 无需重建）
ALTER TABLE doc RENAME TO album;

-- 002: 外键列改名（PostgreSQL 不会随表改名自动改列名，必须显式执行）
ALTER TABLE pic RENAME COLUMN doc_id TO album_id;
ALTER TABLE cbz RENAME COLUMN doc_id TO album_id;

-- 003: 可选：统一约束/索引/序列名（避免认知残留；不影响功能，可同批或后续清理）
ALTER TABLE pic RENAME CONSTRAINT pic_doc_id_fkey TO pic_album_id_fkey;
ALTER TABLE cbz RENAME CONSTRAINT cbz_doc_id_fkey TO cbz_album_id_fkey;
ALTER SEQUENCE doc_id_seq RENAME TO album_id_seq;
-- 其余索引/约束按实际名称核对后处理
```

**说明**：
- PostgreSQL 重命名表 `doc` 后，`album_tag.album_id REFERENCES doc(id)`、`pic`/`cbz` 的 FK 会自动跟随表 OID 生效；但 `pic.doc_id`/`cbz.doc_id` **列名不会自动变**，必须执行 `RENAME COLUMN`，否则新代码查询 `album_id` 会失败。
- 全仓所有原生 SQL 中的 `FROM doc`、`doc.*`、`doc_id`、`ORDER BY doc.id`（`telegrab-db/src/doc.rs`、`opds.rs`、`service/doc.rs` 等）必须同步改为 `album`/`album_id`。
- `task.task_type` 以 jsonb 持久化，当前 serde camelCase 值包含 `docDownload` 等；若同时重命名 `TaskType::DocDownload -> AlbumDownload`，必须提供 serde alias 或数据迁移脚本，否则启动 rehydrate/读取历史任务会解码失败。**建议 TaskType 变体暂不随表改名一起重命名**，单独做带兼容迁移的变更。
- 部署前备份数据库；准备回滚 SQL（反向 rename）或从备份恢复；单实例需在维护窗口执行（见风险）。

### 6.2 Rust/GraphQL/前端迁移

- `telegrab-model/src/entity/doc.rs` → `entity/album.rs`，`Doc` → `Album`，`ShimDoc` → `ShimAlbum`
- `telegrab-model/src/dto/doc.rs` → `dto/album.rs`，`CreateDocReq` → `CreateAlbumReq` 等（`AlbumFilter` 已是 album 命名）
- `telegrab-db`（新 fx）`src/doc.rs` → `db/album.rs`
- GraphQL `Album.docId` → `Album.albumId`，同时 **`Image.docId`（父 Album Global ID）→ `Image.albumId`**（迁移前 `web/schema.graphql` 暴露 `Album.docId: Int!` 与 `Image.docId: String!`；迁移后已全部切换为 `albumId`）
  - **前端最后一步直接切换**：不保留 `docId` deprecated 别名/兼容窗口；已在前后端同一步同步后端 schema、`web/schema.graphql`、Relay 生成物和前端组件（`Album.docId`/`Image.docId` → `albumId`）。
- 前端受影响：`Duplicates.tsx`、`BulkImport.tsx` 中的 `docId`（及所有 Relay `__generated__` 重新生成）——迁移已完成；`generateDocPath` 可选改名未执行，当前仍保留原名称
- `generateDocPath` → `generateAlbumPath`（可选，**未执行**；当前保留函数名与 `docPath` prop）
- 检查 `controller/opds` 的 `{doc_id}` 路由参数命名、测试 fixture、脚本 SQL

### 6.3 迁移原则

- 不删库：ALTER TABLE RENAME + 列 rename，保留已有数据
- 代码全量重命名，DB 表/列名同步改；GraphQL 的 `docId → albumId` 与前端一次性切换（不保留 deprecated 别名）
- 迁移后认知统一：代码、DB、GraphQL 都用 `album`

## 7. 改造风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| album 命名迁移影响面大 | DB + SQL 字符串 + 代码 + GraphQL + 前端 + 已持久化 task JSON | 先补迁移测试和备份/回滚脚本；按阶段 PR；前端阶段一次性切换 `docId → albumId`（无 deprecated 别名）；TaskType 变体改名单独处理 |
| 迁移锁表/停机 | `ALTER TABLE` 获取锁；旧二进制无法查询新表名 | 单实例维护窗口：停 worker/服务 → 备份 → 迁移 → 启动新版本；或做 expand/contract（先加新表/列视图） |
| flow 分层被破坏 | 写操作/网络/缓存混入 flow，测试和维护成本上升 | 严格遵守 §0：flow 只读/返回计划；api/worker 负责事务、外部动作和提交后缓存失效 |
| GraphQL schema 变更 | `docId`→`albumId` 破坏旧前端；CI schema sync 失败 | 后端 schema 与 `web/schema.graphql` 同 PR 更新；`scripts/sync-schema.sh --relay` 重新生成；前后端同版本发布或保留 deprecation |
| 流程 3 客户端逻辑依赖 | web 客户端需配合 | 确认 `useEnqueueTask` 使用 `enqueueTask(input:{id})`；服务端去重 |
| 流程 5b albumList 是新 API | 需新增 resolver | 复用 `find_albums_filtered`/`count_albums_filtered`，只新增 GraphQL 入口 + 测试 |
| OPDS 过滤是新增行为 | 现有 OPDS 未过滤 status，可能展示不完整图集 | 改为 `status >= 2` 语义并补测试；缓存键包含版本并在写入后失效 |
| `album` 重命名影响测试数据/脚本 | fixture、SQL、种子脚本遗漏 | 用 `rg 'doc|doc_id|Doc'` 生成清单逐项核对 |
| 可选缓存故障 | Garnet/Redis 不可用不应影响主业务 | fail-open 降级 NoopCache；启动/运行时超时、熔断、后台重连；缓存不存唯一状态；详见 `dfe-cache-plan.md` |

## 8. 执行顺序（已完成）

```
1. 文档评审确认（已完成）
2. 基础设施前置：迁移目录集中到 server/migrations + backup/rollback 演练（已完成）
3. album 命名迁移（DB 迁移 + SQL/代码/GraphQL/前端）→ cargo test + 迁移测试 + 前端 relay/build（已完成）
4. DFE crate/目录重组（domain/fx/flows/api/model/task 边界）→ cargo build + test 验证（已完成）
5. 逐流程迁移（先只读流程 5/5b/8，再 4/6/7，最后 1a→1b→2a→2b→3）→ 每步集成测试（已完成）
6. 可选缓存层接入（配置后尝试连接 Garnet，成功才启用；失败自动降级）（已完成）
7. 基础设施其余项（systemd/错误处理/健康检查/CI/日志）→ 独立分支推进（已完成）
8. Worker 第二批改进（并发/持久化重试/死信/缓存失效钩子）→ 与 flow 迁移解耦后的独立分支（已完成；Dead 前端暴露暂缓）
```

> 非阻塞遗留：`TaskType::DocDownload` 内部名保留以兼容历史 task JSON；GraphQL Dead 暂映射 `FAILED`，前端尚未暴露 `DEAD`；`generateDocPath` 可选改名未执行。
