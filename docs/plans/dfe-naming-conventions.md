# DFE 命名与模块组织约定

> **实施状态（2026-12-28）**：crate 拆分、SQL/DB/GraphQL 命名迁移与前端 `docId → albumId` 已完成；§1–§8 的“当前/改为”对照保留为改造前记录。**例外**：`TaskType::DocDownload` 与配置键 `worker.concurrency.doc_download` 为兼容历史 task JSON 保留；`generateDocPath`/`docPath` 可选改名未执行；`web/schema.graphql` 已是 `albumId`。
>
> 本文档定义 telegrab DFE 改造中的函数命名、模块组织、SQL 生成约定。
> 与 `dfe-business-model.md` 配套使用；crate 布局以业务建模 §5.1 为准：
> `telegrab-domain`、`telegrab-model`、`telegrab-fx`、`telegrab-flows`、`telegrab-api`（二进制仍名 `telegrab`）、`telegrab-task`、`telegrabber`，迁移目录统一为 `server/migrations/`。

## 1. 命名问题诊断

当前代码存在的命名与组织问题（已按当前仓库核对）：

| # | 问题 | 示例 | 影响 |
|---|---|---|---|
| 1 | service 与 repository 同义异名 | `service::doc::get_doc_by_id` → `repo::doc::find_by_id` | 找函数要跨两层查 |
| 2 | 查询动词混乱 | `get_*` / `find_*` / `search_*` / `list_*` / `count_*` 混用 | 无法从函数名判断读列表还是读单条 |
| 3 | doc/album 命名残留 | service 用 `doc_id`，repo 用 `album_id`，DB 列名也有 `doc_id`/表名 `doc` | 认知不统一 |
| 4 | 参数名不统一 | `pool` vs `db_pool` | 风格不一致 |
| 5 | 含义隐晦的函数名 | `has_status_0_pics_by_doc_id`、`find_cursor_with_cursor` | 看不出业务意图 |
| 6 | SQL 生成散落两层 | `album_order_clause`/`DocSortColumn` 生成 ORDER BY 在 service，`push_album_filter_conditions` 在 repo | SQL 拼接逻辑分散 |
| 7 | service 大量透传 | `service::doc::get_doc_by_id` = `repo::doc::find_by_id` | 多一层无意义间接 |
| 8 | repo 接收 SQL 片段 | `find_page(pool, sort_clause, pagination_clause)` | 数据访问层被注入 SQL 逻辑 |
| 9 | 返回顺序易错 | 分页参数以裸 tuple 表示 `(limit, offset)`/`(offset, limit)` 混用 | 容易写反导致 SQL 错页 |
| 10 | 排序枚举不完整 | `DocSortColumn` 缺 `PageDate`，而 GraphQL `AlbumSortBy` 有 `PageDate` | 新查询排序无法映射 |

---

## 2. 分层命名约定

### 2.0 总体边界

- `domain`：纯规则函数，不依赖 `telegrab-model`（model 带 sqlx/async-graphql derive），不依赖 I/O/缓存/数据库。
- `flows`：只读 fx/db + 应用 domain + 返回结果/计划；**不写库、不抓取、不写缓存、不入队任务**。
- `fx`：数据库/网络/文件系统/缓存底层操作；SQL 与序列化细节封装在 fx 内部。
- `api`（含 `telegrab-task` 的 api/worker 适配层）：事务、调用 flow、通过 fx 持久化、提交后缓存失效/事件/入队下一阶段任务。

### 2.1 domain 层 — 纯函数，命名描述规则

| 模式 | 示例 | 说明 |
|---|---|---|
| `is_*` | `is_duplicate_url(url, existing)` | 返回 bool 的判断 |
| `validate_*` | `validate_telegra_url(url)` | 返回 Result 的校验 |
| `parse_*` | `parse_telegra_html(html)` | 纯解析/转换 |
| `resolve_*` | `resolve_sort(sort_by, order)` | 参数 → 结构 |
| `compute_*` | `compute_related(counts)` | 计算 |
| `build_*` | `build_cbz_filename(album)`, `build_cursor_pagination(...)` | 构造结果 |

domain 函数名描述**规则本身**，不描述数据来源或保存行为。

### 2.2 flows 层 — 编排函数，命名描述业务操作

| 模式 | 示例 | 说明 |
|---|---|---|
| `<verb>_<entity>` | `import_album(pool, url)` | 读取 + 决策，返回 `ImportDecision` |
| | `parse_album(album, html)` | 纯解析计划，返回 `ParsePlan` |
| | `plan_download(album, pics, existing_files)` | 生成下载计划 |
| | `archive_album(album, pics)` | 生成归档计划 |
| | `manage_tags(pool, op, input)` | 标签查询/变更计划 |
| | `manage_tasks(pool, op, input)` | 任务规则决策 |

- flow 函数名是业务流程名称，不加 `get`/`find`/`list` 前缀——flow 是操作/决策，不是查询。
- **flow 不接收缓存参数**，不执行写库、HTTP 下载、文件写入、任务入队或缓存失效。
- 当前 docs 中“pool + fx 直调”是标准形态；**不引入 `DbPort/FetchPort` 全量 trait 端口**（见测试方案与以下说明）。

### 2.3 fx 层 — 数据库操作，CRUD + 查询动词

| 操作 | 动词 | 示例 | 返回 |
|---|---|---|---|
| 插入 | `insert` | `insert_album(pool, url)` | `Album` |
| 按 ID 读 | `find_by_id` | `find_album_by_id(pool, id)` | `Result<Album>` |
| 按字段读 | `find_by_<field>` | `find_album_by_url(pool, url)` | `Result<Option<Album>>` |
| 按 ID 批量读 | `find_by_ids` | `find_albums_by_ids(pool, ids)` | `Result<Vec<Album>>` |
| 按父 ID 读 | `find_by_<parent>_id` | `find_pics_by_album_id(pool, album_id)` | `Result<Vec<Pic>>` |
| 列表（带过滤） | `find_filtered` | `find_albums_filtered(pool, filter, &sort, limit, offset)` | `Result<Vec<Album>>` |
| 计数 | `count` | `count_albums(pool)` / `count_albums_filtered(pool, filter)` | `i64` |
| 更新 | `update_by_id` | `update_album_by_id(pool, id, req)` | `Result<Album>` |
| 删除 | `delete_by_id` | `delete_album_by_id(pool, id)` | `u64` |
| 关联操作 | `associate` / `dissociate` | `associate_tag_to_album(pool, album_id, tag_id)` | `()` |

**关键规则**：
- fx 层统一用 `find_*` 不用 `get_*`（`get` 暗示业务获取，`find` 暗示数据查询）
- fx 层统一 `pool: &PgPool` 参数名（或 `&mut Transaction<'_, Postgres>` 用于事务写操作）
- fx 层统一 `<entity>_by_<field>` 格式，不用缩写
- 不再传 SQL 片段（`sort_clause`、`pagination_clause`）给 fx——排序和分页参数由 domain 结构化后传入
- SQL 字符串全部使用新表/列名 `album`/`album_id`，禁止残留 `doc`/`doc_id`
- fx/cache 命名：`get_json<T>` / `set_json<T>` / `invalidate_version(domain)`，失败返回 `CacheError` 由 api 降级处理（详见 `dfe-cache-plan.md`）

### 2.4 api 层 — GraphQL resolver / 队列消费者，命名与 GraphQL schema 对齐

- api 层函数名与 GraphQL schema 字段名一一对应（snake_case 方法实现 camelCase 字段），不需要额外命名约定。
- resolver 负责：调用 flow/fx、开事务、提交后缓存失效、任务入队、事件广播；业务规则仍在 domain/flow。
- `telegrab-task` 的 worker handler 命名 `process_<task_type>_task`，内部遵循“读取 → flow 决策 → fx 外部/持久化 → 提交后失效/入队/事件”的同一顺序。

---

## 3. SQL 生成收归 domain + fx

### 3.1 当前问题

SQL 生成散落两层：
- `service::doc::DocSortColumn`（原描述写作 `album_order_clause`）在 service 层生成 SQL ORDER BY 片段
- `repository::doc::push_album_filter_conditions` 在 repo 层构建 WHERE 条件
- repo 接收 SQL 片段字符串（`sort_clause`、`pagination_clause`），拼接 SQL 并使用 `AssertSqlSafe`

### 3.2 改造方案

**domain 生成结构化参数**，**fx 接收结构并映射为 SQL**：

```rust
// telegrab-domain/src/pagination.rs — 纯函数，不依赖 sqlx/async-graphql
pub enum SortColumn {
    Id,
    Url,
    PageTitle,
    Title,
    Status,
    PageCount,
    PageDate,
    CreatedAt,
    UpdatedAt,
}

pub enum SortDirection { Asc, Desc }

pub struct SortSpec {
    pub column: SortColumn,
    pub direction: SortDirection,
}

/// 与 GraphQL AlbumSortBy 的所有变体一一对应（含 PageDate）。
pub fn resolve_sort(sort_by: AlbumSortBy, order: Option<SortOrder>) -> SortSpec {
    let direction = match order {
        Some(SortOrder::Asc) => SortDirection::Asc,
        _ => SortDirection::Desc,
    };
    SortSpec { column: sort_by.into(), direction }
}

/// 明确的命名结构，避免 tuple 顺序写反。
pub struct PageWindow {
    pub limit: i64,
    pub offset: i64,
}

/// 分页参数校验与规范化；返回结构体，调用方使用 `window.limit` / `window.offset`。
pub fn normalize_pagination(page: i32, page_size: i32) -> PageWindow {
    let page = page.max(1);
    let page_size = page_size.clamp(1, 100);
    let offset = (page - 1) as i64 * page_size as i64;
    PageWindow { limit: page_size as i64, offset }
}
```

> `AlbumSortBy`/`SortOrder` 在 domain 中定义纯枚举（或由 api 映射为 domain 枚举），不要引入 async-graphql 依赖。

```rust
// telegrab-fx/src/db/album.rs — 接收结构，内部映射为 SQL
pub async fn find_albums_filtered(
    pool: &PgPool,
    filter: &AlbumFilter,
    sort: &SortSpec,
    limit: i64,
    offset: i64,
) -> Result<Vec<Album>, sqlx::Error> {
    let order_clause = match sort.column {
        SortColumn::Id => "album.id",
        SortColumn::Url => "album.url",
        SortColumn::PageTitle => "album.page_title",
        SortColumn::Title => "album.title",
        SortColumn::Status => "album.status",
        SortColumn::PageCount => "album.page_count",
        SortColumn::PageDate => "album.page_date",
        SortColumn::CreatedAt => "album.created_at",
        SortColumn::UpdatedAt => "album.updated_at",
    };
    let direction = match sort.direction {
        SortDirection::Asc => "ASC",
        SortDirection::Desc => "DESC",
    };

    let mut qb: QueryBuilder<Postgres> = QueryBuilder::new(
        "SELECT album.*, cbz.id as cbz_id FROM album LEFT JOIN cbz ON album.id = cbz.album_id WHERE ",
    );
    push_album_filter_conditions(&mut qb, filter);
    qb.push(" ORDER BY ").push(order_clause).push(" ").push(direction);
    qb.push(" LIMIT ").push_bind(limit).push(" OFFSET ").push_bind(offset);
    qb.build_query_as().fetch_all(pool).await
}
```

**关键变化**：
- domain 生成 `SortSpec` / `PageWindow`，不生成 SQL 字符串
- fx 接收结构，内部映射为 SQL——SQL 知识封装在 fx
- 上层（API/flow）不接触任何 SQL 片段
- `push_album_filter_conditions` 保留在 fx 内部（它是 fx 的 SQL 构建细节）
- 所有 SQL 使用 `album` / `album_id`，不再需要 `AssertSqlSafe` 拼接用户输入
- 游标分页保留 `build_cursor_pagination`（domain 纯函数），`albums` 保持 Relay Connection；`albumList` 使用 `PageWindow` offset 分页

---

## 4. 含义隐晦函数名重命名

| 当前名 | 问题 | 改为 | 所在层 |
|---|---|---|---|
| `has_status_0_pics_by_doc_id` | “status 0” 含义不明 | `has_undownloaded_pics_by_album_id` | fx/db/pic |
| `exists_status_0_by_doc_id` | 同上，与上一函数重复 | 合并到 `has_undownloaded_pics_by_album_id` | fx/db/pic |
| `find_cursor_with_cursor` | “cursor with cursor” 令人困惑 | `find_by_cursor` | fx/db/album |
| `find_cursor_no_cursor` | 同上 | `find_first_page` | fx/db/album |
| `MutatePicReq` | “Mutate” 非惯用 | `CreatePicReq` / `UpdatePicReq` | domain/dto(model) |
| `get_all_docs` | “all” 暗示无分页 | `find_all_albums`（如确需全量）或删除（用分页替代） | fx/db/album |
| `update_parsed_doc` | “parsed” 含义模糊 | `save_parsed_album`（flow 计划后的 api 调用）/ fx `save_parsed_album` | fx/db/album |
| `album_order_clause`/`DocSortColumn` | 返回 SQL 片段/枚举缺 PageDate | `resolve_sort` 返回 `SortSpec`（含 PageDate） | service → domain |
| `push_album_filter_conditions` | SQL 构建细节泄漏到 repo 接口 | 保留在 fx 内部，不暴露给上层 | repo → fx 内部 |
| `find_docs_filtered`/`count_docs_filtered` | doc 残留 | `find_albums_filtered` / `count_albums_filtered` | fx/db/album |
| `find_pics_by_doc_id` | doc_id 残留 | `find_pics_by_album_id` | fx/db/pic |
| `find_cover_by_doc_id` | doc_id 残留 | `find_cover_by_album_id` | fx/db/pic |
| `find_cbz_by_doc_id` | doc_id 残留 | `find_cbz_by_album_id` | fx/db/cbz |
| `find_doc_in_queue` / `is_doc_active` | doc 残留 | `find_album_in_queue` / `is_album_active` | telegrab-task/queue |
| `TaskType::DocDownload` | doc 残留 | **暂保留**（jsonb 历史兼容），后续独立迁移为 `AlbumDownload` + serde alias | model/task |

---

## 5. 模块组织约定

### 5.1 domain 模块（`telegrab-domain`）

```
domain/
├── lib.rs
├── album_rules.rs     # 幂等判断、URL 校验、HTML 解析、Album 状态转换规则
├── tag_rules.rs       # 标签关联规则、相关标签计算
├── pagination.rs      # SortSpec/PageWindow/游标分页、分页规范化
├── download_rules.rs  # 重复图片判断、CBZ 命名、ComicInfo 规则
└── task_rules.rs      # 任务状态转换/重试规则
```

每个文件对应一个业务域，文件内函数围绕该域规则。跨域规则不在此层。domain 不依赖 `telegrab-model`/sqlx/async-graphql/reqwest/redis。

### 5.2 flows 模块（`telegrab-flows`）

```
flows/
├── album_flow.rs      # 流程 1a: import_album（只读 + ImportDecision）
├── parse_flow.rs      # 流程 1b: parse_album（纯 ParsePlan）
├── download_flow.rs   # 流程 2a/2b/7: plan_download / archive_album / check_integrity
├── tag_flow.rs        # 流程 4: manage_tags（读取 + 规则/计划）
└── task_flow.rs       # 流程 6: manage_tasks（读取 + 任务状态决策）
```

每个文件对应一个业务流程。flow 函数名 = 业务操作名。
**flow 依赖关系**：`telegrab-flows` → `telegrab-fx`（只读调用）+ `telegrab-domain` + `telegrab-model`（数据类型）；不依赖 `telegrab-api`、`telegrab-task`。

### 5.3 fx 模块（`telegrab-fx`）

```
fx/
├── db/
│   ├── album.rs       # album CRUD + 查询 + 过滤/SQL
│   ├── pic.rs         # pic CRUD + 查询
│   ├── tag.rs         # tag CRUD + 查询 + 关联
│   ├── cbz.rs         # cbz CRUD
│   └── task.rs        # task 持久化
├── fetch/             # HTTP 抓取 telegra.ph / 下载图片
├── archive/           # CBZ 归档（临时文件+原子 rename）、ComicInfo.xml、hash sidecar
└── cache/             # 可选 Garnet/Redis 缓存（RESP）+ Noop 降级实现
```

fx/db/ 按实体分文件，每个文件内函数围绕该实体的数据操作。SQL 构建细节封装在文件内部，不暴露给上层。
fx 不依赖 flows/api；fx/cache 由 api/worker 调用，不进入 flow。

### 5.4 api 模块（`telegrab-api`）

```
api/
├── main.rs / startup.rs / state.rs / configuration.rs / telemetry.rs / shutdown_signal.rs
├── schema/
│   ├── album_mutation.rs    # 1a/4: addAlbum/addAlbums/updateAlbum/deleteAlbum/deleteAlbums
│   ├── album_query.rs       # 5: albums/album/albumSearch/randomAlbum
│   ├── album_admin_query.rs # 5b: albumList（新增）
│   ├── download_mutation.rs # 2a/2b/3: enqueueAlbums/enqueueTask
│   ├── tag_mutation.rs      # 4
│   ├── tag_query.rs         # 4/5
│   ├── task_query.rs        # 6
│   ├── task_mutation.rs     # 6
│   ├── task_subscription.rs # 2a/2b/3/6: events
│   ├── image_query.rs       # 5
│   ├── node_query.rs        # Relay Node
│   ├── stats_query.rs       # 5
│   └── integrity_query.rs   # 7
├── controller/
│   ├── assets.rs            # REST: 图片服务 + CBZ 下载
│   ├── opds/                # 流程 8: OPDS v1/v2
│   └── health_check.rs      # /api/health[/ready|/live]
└── middleware/              # request_id
```

api/schema/ 按 GraphQL 操作类型分文件（mutation/query/subscription），与 GraphQL schema 文件对应。
`telegrab-task` 的 worker 属于 api/worker 适配层，命名与流程对应（见 `worker-improvements.md`）。

### 5.5 迁移目录

- 所有 SQL 迁移位于 `server/migrations/`（`YYYYMMDDHHMMSS_<snake_case>.sql`）。
- 应用内使用 `sqlx::migrate!("../../migrations")`（相对 crate 根目录）；CLI `scripts/init_db.sh` 从 `server/` 执行 `sqlx migrate run`。
- 不再使用 `../telegrab-db/migrations` 相对 crate 路径。

---

## 6. 改造前后对比

### 6.1 “获取图集详情”调用链

```
当前（3 层，2 次改名）:
  api → service::doc::get_doc_by_id → repository::doc::find_by_id

改造后（2 层，0 次改名）:
  api → fx::db::album::find_album_by_id(pool, id)
  （可选缓存：api 先查 fx/cache，命中则直接返回；未命中走 fx/db 并回填）
```

### 6.2 “导入图集”调用链

```
当前（3 层，SQL 散落）:
  api → service::doc::create_doc（幂等+SQL）→ repository::doc::create

改造后（符合 DFE）:
  api → flows::album_flow::import_album(pool, url)
            ├─ fx::db::album::find_album_by_url（只读）
            └─ domain::album_rules::validate_telegra_url / is_duplicate_url
        → 返回 ImportDecision
      api 事务内 fx::db::album::insert_album（捕获唯一冲突回读）
      → 提交 → 入队 HtmlParse → 失效 album 列表/统计缓存
```

### 6.3 “列表查询”调用链

```
当前（3 层，SQL 片段传递）:
  api → service::doc::get_docs（生成 sort_clause + pagination_clause）
     → repository::doc::find_page(pool, sort_clause, pagination_clause)

改造后（2 层，结构化参数 + 可选缓存）:
  api → domain::pagination::resolve_sort(sort_by, order) → SortSpec
     → fx::db::album::find_albums_filtered(pool, filter, &sort, limit, offset)
     （albums 游标分页走 build_cursor_pagination / find_by_cursor；albumList offset 走 PageWindow）
  fx 内部将 SortSpec 映射为 SQL ORDER BY
```

---

## 7. 迁移策略

> 基础设施的迁移目录集中、备份/回滚演练先于 crate 重命名完成（见 `infrastructure-improvements.md` §1）。
> 命名改良与 DFE 目录重组**同步进行**，但分阶段保证每步可编译：

1. **迁移准备**：迁移集中到 `server/migrations/`、路径更新、备份/回滚脚本、characterization 测试
2. **album 重命名阶段**：DB 迁移（表/列）+ 代码/SQL 重命名；GraphQL `docId → albumId` 与前端在最后阶段一次性切换（不保留 deprecated 别名）
3. **crate 重命名/拆分**：`telegrab-db` → `telegrab-fx`、`telegrab` → `telegrab-api`，新增 `telegrab-domain`/`telegrab-flows`，同时按新命名写入；`telegrab-model` 保留
4. **逐流程迁移**：每个流程的函数按新命名写入新位置，并补集成测试
5. **缓存层接入**：在 fx 增加可选 cache，api/worker 接入读穿与提交后失效（独立分支，可后置）

不建议先改命名再改结构——两轮全量搜索替换浪费时间；但 album DB rename 与 TaskType/jsonb 兼容必须独立仔细处理，不与 TaskType 变体重命名捆绑。

---

## 8. 完整重命名对照表

> 以下为基于当前代码的全量对照；执行前用 `rg '\bDoc\b|doc_id|docId|docPath|find_doc|get_doc|update_doc|delete_doc|has_status_0_pics_by_doc_id' server web` 生成机器清单逐项勾选。

### 8.1 entity / DTO 层（`telegrab-model`）

| 当前 | 改为 | 备注 |
|---|---|---|
| `Doc` | `Album` | 核心重命名；`entity/doc.rs` → `entity/album.rs` |
| `ShimDoc` | `ShimAlbum` | |
| `doc_id`（字段） | `album_id` | pic/cbz/关联表 |
| `CreateDocReq` | `CreateAlbumReq` | `dto/doc.rs` → `dto/album.rs` |
| `UpdateDocReq` | `UpdateAlbumReq` | |
| `AlbumFilter` | `AlbumFilter` | 已用 album，保持 |
| `AlbumStatus` | `AlbumStatus` | 语义：0 Imported / 1 Processing / >=2 Complete；定义保留在 model 或纯枚举在 domain |
| `TaskType::DocDownload` | 暂保留，后续独立迁移为 `AlbumDownload` | jsonb 持久化兼容，见 §7/业务建模 §6 |

### 8.2 fx/db 层（`telegrab-fx/src/db/`）

| 当前 | 改为 |
|---|---|
| `doc::create` | `album::insert_album` |
| `doc::find_by_url` | `album::find_album_by_url` |
| `doc::find_by_id` | `album::find_album_by_id` |
| `doc::find_random` | `album::find_random` |
| `doc::find_random_excluding` | `album::find_random_excluding` |
| `doc::find_by_ids` | `album::find_albums_by_ids` |
| `doc::find_page` | `album::find_albums_filtered`/分页查询（按实际用途拆分） |
| `doc::count` | `album::count_albums` |
| `doc::find_parsed` | `album::find_parsed_albums` |
| `doc::find_unparsed` | `album::find_unparsed_albums` |
| `doc::delete_by_id` | `album::delete_album_by_id` |
| `doc::update` | `album::update_album_by_id` |
| `doc::update_parsed` | `album::save_parsed_album` |
| `doc::update_status` | `album::update_album_status` |
| `doc::search_by_keyword` | `album::search_albums_by_keyword` |
| `doc::count_by_keyword` | `album::count_albums_by_keyword` |
| `doc::search_by_keyword_tagged` | `album::search_albums_by_keyword_tagged` |
| `doc::count_by_keyword_tagged` | `album::count_albums_by_keyword_tagged` |
| `doc::count_docs_filtered` | `album::count_albums_filtered` |
| `doc::find_docs_filtered` | `album::find_albums_filtered` |
| `doc::find_cursor_with_cursor` | `album::find_by_cursor` |
| `doc::find_cursor_no_cursor` | `album::find_first_page` |
| `pic::create` | `pic::insert_pic` |
| `pic::find_by_id` | `pic::find_pic_by_id` |
| `pic::find_cover_by_doc_id` | `pic::find_cover_by_album_id` |
| `pic::find_by_ids` | `pic::find_pics_by_ids` |
| `pic::find_by_doc_id` | `pic::find_pics_by_album_id` |
| `pic::has_status_0_pics_by_doc_id` | `pic::has_undownloaded_pics_by_album_id` |
| `pic::exists_status_0_by_doc_id` | （合并到上一函数） |
| `pic::update_by_id` | `pic::update_pic_by_id` |
| `pic::update_status_by_id` | `pic::update_pic_status` |
| `pic::delete_by_id` | `pic::delete_pic_by_id` |
| `tag::create` | `tag::insert_tag` |
| `tag::find_by_id` | `tag::find_tag_by_id` |
| `tag::find_by_name` | `tag::find_tag_by_name` |
| `tag::find_all_with_count` | `tag::find_all_tags_with_count` |
| `tag::search_by_name` | `tag::search_tags_by_name` |
| `tag::find_recent` | `tag::find_recent_tags` |
| `tag::find_by_ids` | `tag::find_tags_by_ids` |
| `tag::find_for_album` | `tag::find_tags_for_album` |
| `tag::find_related` | `tag::find_related_tags` |
| `tag::find_album_ids_for_tag` | `tag::find_album_ids_for_tag`（保留/规范化为 `find_album_ids_by_tag_id`） |
| `tag::update` | `tag::update_tag_by_id` |
| `tag::delete` | `tag::delete_tag_by_id` |
| `tag::add_to_album` | `tag::associate_tag_to_album` |
| `tag::remove_from_album` | `tag::dissociate_tag_from_album` |
| `tag::album_tag_exists` | `tag::tag_associated_with_album` |
| `tag::name_exists` | `tag::tag_name_exists` |
| `cbz::create` | `cbz::insert_cbz` |
| `cbz::find_by_id` | `cbz::find_cbz_by_id` |
| `cbz::find_by_doc_id` | `cbz::find_cbz_by_album_id` |
| `cbz::find_by_path` | `cbz::find_cbz_by_path` |
| `cbz::update` | `cbz::update_cbz_by_id` |
| `cbz::remove_by_id` | `cbz::delete_cbz_by_id` |
| `telegrab-db/src/opds.rs` | 删除/并入 `fx/db/album.rs` 过滤查询（`status >= 2`） |
| `telegrab-db/migrations/` | `server/migrations/`（路径与 crate 解耦） |
| `telegrab-db/src/task.rs` | `fx/db/task.rs`（同时修正 `status_from_str` 不 panic，见 worker 文档） |

### 8.3 service → flows / 删除或保留 fx 层

| 当前 | 改为 |
|---|---|
| `service::doc::create_doc` | `flows::album_flow::import_album`（决策）+ api 事务插入 |
| `service::doc::get_doc_by_id` | （删除，API 直连 `fx::db::album::find_album_by_id`） |
| `service::doc::get_random_doc` | （删除，API 直连 `fx::db::album::find_random`） |
| `service::doc::get_random_doc_excluding` | （删除，API 直连 fx） |
| `service::doc::get_docs_by_ids` | （删除，API 直连 fx） |
| `service::doc::get_parsed_docs` | （删除，API/OPDS 直连 fx） |
| `service::doc::get_unparsed_docs` | （删除或由 flow/worker 调用 fx） |
| `service::doc::delete_doc_by_id` | （删除，API 直连 fx） |
| `service::doc::update_doc` | `flows::album_flow::update_album`（校验）+ api 持久化 |
| `service::doc::update_doc_status` | （删除，api/worker 直连 fx） |
| `service::doc::update_parsed_doc` | `flows::parse_flow::parse_album`（计划）+ worker 调 fx `save_parsed_album` |
| `service::doc::get_docs` | （删除，API 用 domain SortSpec/PageWindow + fx） |
| `service::doc::get_cursor_based_pagination_docs` | （删除，API 用 domain 游标 + fx） |
| `service::doc::get_all_docs` | （删除或改名 `find_all_albums`，谨慎使用） |
| `service::doc::DocSortColumn` / `album_order_clause` | `domain::pagination::SortColumn` / `resolve_sort` |
| `service::tag::*` | `flows::tag_flow::*`（只读/计划）+ api 事务写 |
| `service::pic::*` | （删除，API/worker 直连 fx 或经下载 flow 计划） |
| `service::cbz::*` | （删除，API/worker 直连 fx） |
| `service::helper::build_cursor_pagination` | `domain::pagination::build_cursor_pagination` |
| `service::integrity::check_album_integrity` | `flows::download_flow::check_integrity`（嵌入 2a/3）+ api 集成查询/修复 |
| `service::tag_suggestion.rs` | `domain::tag_rules`（纯文本解析/建议规则）或保留在 domain |
| `telegrab-core/src/archive/`、`fetch/` | 迁至 `telegrab-fx/src/archive/`、`fetch/` |
| `telegrab-core/src/opds.rs` | 读取/流式逻辑按职责拆分：查询归 fx，XML 生成归 api/opds；`resolve_entries` 数据读取走 fx |
| `telegrab-core/src/runtime/{config,graceful,util}.rs` | `util` 纯函数归 domain 或 fx；config 归 api；graceful 归 task/api runtime |

### 8.4 task/worker/queue 层

| 当前 | 改为 |
|---|---|
| `QueueState::find_doc_in_queue` | `find_album_in_queue` |
| `QueueState::is_doc_active` | `is_album_active` |
| worker 中 `service::doc::*` / `service::pic::*` / `service::cbz::*` | 按流程改调 `flows::*` + `fx::db::*` + `fx::fetch/archive` |
| worker 中 `doc_id` 局部变量/字段 | `album_id` |
| `TaskType::HtmlParse/DocDownload/...` | 保留当前 serde 兼容名（见 §4），GraphQL 映射表见业务建模 §2.2 |
| `TaskStatus` | 新增重试/DLQ 状态时同步 model enum、DB text、GraphQL schema、前端 `taskStore.ts` |

### 8.5 API / 前端 / OPDS 残留

| 当前 | 改为 |
|---|---|
| `GAlbum.doc_id`（GraphQL `docId`）、`GImage.doc_id` | 前端最后阶段一次性切换为 `albumId`（不保留 deprecated 别名） |
| 前端 `Duplicates.tsx` / `BulkImport.tsx` 的 `docId` | `albumId`（`pnpm relay` 重新生成所有 `__generated__`） |
| `web/src/utils.ts::generateDocPath` | 可选改 `generateAlbumPath`（**未执行**；调用方 Gallery/Album/AlbumBrowse，prop 同步见前端方案） |
| `AlbumImage.tsx`、`ThumbnailStrip.tsx`、`AlbumBrowse.tsx` 的 `docPath` prop | 若同步改名则 `albumPath`（**未执行**，当前保留 `docPath`） |
| OPDS 路由 `{doc_id}` | 可改 `{album_id}`（URL 外部可见，先确认阅读器链接兼容） |
| 前端 `admin-albums.tsx` 方案 | 改为 `web/src/routes/admin/albums.tsx` 或 `admin.albums.tsx`，Route id `/admin/albums`，重新生成 `routeTree.gen.ts` |
| 前端新增 `albumList` | 后端先加 GraphQL query + schema.graphql + `pnpm relay`；详见前端方案 |

### 8.6 新增 fx/cache 命名

| 操作 | 命名/位置 |
|---|---|
| 缓存配置 | `telegrab-api`/`configuration.rs` 的 `CacheSettings`（`url` 为空即禁用） |
| 缓存后端 | `telegrab-fx/src/cache/mod.rs`：`CacheBackend::{Disabled, Redis(Garnet)}` / `CacheClient` |
| 读写 | `get_json<T>(key)`、`set_json<T>(key, value, ttl)`、`delete(key)`、`bump_version(namespace)` |
| 降级/探活 | `probe().await`（PING）、`circuit_breaker`、后台重连（仅日志，不影响业务） |
