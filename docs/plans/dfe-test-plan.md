# DFE 测试方案

> **实施状态（2026-12-28）**：DFE 分层测试已落地。当前 `cargo test --all-features` 为 **58 passed / 0 failed / 6 ignored**；ignored 集成测试覆盖真实 PostgreSQL（迁移、album 过滤、OPDS 可见性等）与可选 Garnet/Redis（`TELEGRAB_TEST_REDIS_URL`，未设置时跳过），测试文件位于 `telegrab-domain/tests`、`telegrab-flows/tests`、`telegrab-fx/tests/{album_filter,archiver,cache_garnet,fetch_compression,migration,opds_visibility,parser}.rs`、`telegrab-task/tests/queue.rs`。CI 已运行 `cargo test --all-features`、`cargo test --all-features -- --ignored` 与 schema sync check。以下章节保留设计阶段说明（含“38 个测试/无集成测试”等改造前基线，已过时）。
>
> 本文档定义 telegrab 系统的测试策略，覆盖 DFE 各层。
> 核心约束：**不联网、不依赖外部网络、数据库用真实 PostgreSQL 临时建删；可选缓存用内存 fake 单测，Garnet/Redis 集成测试按环境变量可选启用**。

## 1. 测试分层

| 层 | 测试类型 | 联网 | 数据库 | 缓存 | 运行命令 |
|---|---|---|---|---|---|
| **domain** | 纯函数单元测试 | 否 | 无 | 无 | `cargo test` |
| **flows（纯计划函数）** | 单元测试（纯输入输出） | 否 | 无 | 无 | `cargo test` |
| **flows（读取型）** | 集成测试 | 否 | 真实 PG（临时建删） | 无 | `cargo test -- --ignored` |
| **fx/db** | 集成测试 | 否 | 真实 PG（临时建删） | 无 | `cargo test -- --ignored` |
| **fx/fetch** | 集成测试（mockito 本地 server / fixture HTML） | 否（仅 loopback） | 无 | 无 | `cargo test` |
| **fx/cache** | 单元测试（fake/noop）+ 可选 Garnet 集成 | 否（可选 loopback/服务） | 无 | fake/可选 Garnet | `cargo test`（Garnet 可选 `TELEGRAB_TEST_REDIS_URL` + ignored） |
| **fx/archive** | 集成测试（tempfile + 本地文件） | 否 | 无 | 无 | `cargo test` |
| **api** | 集成测试（`tower::ServiceExt::oneshot` + 真实 PG） | 否 | 真实 PG（临时建删） | fake/noop | `cargo test -- --ignored` |
| **task** | 单元测试（内存队列） | 否 | 无 | 无 | `cargo test` |
| **migration** | 集成测试（真实 PG，从旧 schema 升到 album） | 否 | 真实 PG（临时建删） | 无 | `cargo test -- --ignored` |

**设计原则**：
- `cargo test` 跑所有不需要 PostgreSQL 的测试（domain、纯 flow 计划、fx/fetch mockito、fx/archive tempfile、fx/cache fake、task），秒级完成。
- `cargo test -- --ignored` 跑需要真实 PostgreSQL 的测试（fx/db、读取型 flows、migration、api）+ 可选 Garnet 集成测试（未配置 `TELEGRAB_TEST_REDIS_URL` 时直接 skip/return，不 panic）。
- 注意 Cargo 语法：`#[ignore]` 测试要写成 `cargo test -- --ignored`（不是 `cargo test --ignored`）；`cargo test -- --skip ignored` 不会跳过 ignored 测试。
- **不引入 `DbPort`/`FetchPort` 全量 trait 端口**：flow 直接调用 `fx/db` 只读函数，符合 DFE manifesto 且避免 trait 与 fx 签名漂移。flow 的纯计算部分写成纯函数单测；读取型 flow 使用真实 PG 集成测试；fx/fetch 使用本地 mockito server（通过 `HttpClientManager` 指向 mock URL）。
- 测试必须通过当前 CI 的 `clippy --all-targets --all-features --tests -- -D warnings`。

---

## 2. 数据库测试设计：真实 PostgreSQL 临时建删

### 2.1 问题

PostgreSQL 特有语法（`ANY($1)`、`RETURNING`、`ON CONFLICT`、`ILIKE`）在 SQLite 上不兼容。mock 数据库会掩盖真实 SQL 错误。需要用真实 PostgreSQL 测试 fx/db、读取型 flow 与 api。

### 2.2 方案：RAII 测试 fixture，唯一数据库名 + 完整迁移

```rust
// telegrab-fx/tests/test_helper.rs
use sqlx::postgres::{PgPool, PgPoolOptions};
use std::sync::atomic::{AtomicU64, Ordering};

static DB_SEQ: AtomicU64 = AtomicU64::new(0);

fn test_pg_admin_url() -> String {
    std::env::var("TELEGRAB_TEST_PG_URL")
        .unwrap_or_else(|_| "postgres://postgres:postgres@localhost:5432/postgres".into())
}

/// 测试数据库句柄。创建唯一数据库、运行全部迁移；Drop 时尽力清理，
/// 推荐测试末尾显式 `db.finish().await` 保证 DROP 完成。
pub struct TestDb {
    pub pool: PgPool,
    pub db_name: String,
    admin_url: String,
}

impl TestDb {
    pub async fn setup() -> Self {
        let admin_url = test_pg_admin_url();
        let admin_pool = PgPoolOptions::new()
            .max_connections(1)
            .connect(&admin_url)
            .await
            .expect("Failed to connect to PostgreSQL admin. Set TELEGRAB_TEST_PG_URL or start local PG");

        let db_name = format!(
            "telegrab_test_{}_{}",
            std::process::id(),
            DB_SEQ.fetch_add(1, Ordering::Relaxed)
        );
        // 防御性清理残留同名库（With FORCE 需 PostgreSQL 13+，CI 使用 postgres:16）
        let _ = sqlx::query(&format!("DROP DATABASE IF EXISTS {db_name} WITH (FORCE)"))
            .execute(&admin_pool)
            .await;
        sqlx::query(&format!("CREATE DATABASE {db_name}"))
            .execute(&admin_pool)
            .await
            .expect("Failed to create test database");

        // 从 admin URL 替换数据库路径；不假设 URL 一定以 /postgres 结尾
        let test_url = replace_database_in_url(&admin_url, &db_name);
        let pool = PgPoolOptions::new()
            .max_connections(5)
            .connect(&test_url)
            .await
            .expect("Failed to connect to test database");

        // 迁移统一位于 server/migrations/；从 crate 根（CARGO_MANIFEST_DIR）计算路径
        sqlx::migrate!("../../migrations")
            .run(&pool)
            .await
            .expect("Failed to run migrations");

        Self { pool, db_name, admin_url }
    }

    pub async fn finish(mut self) {
        self.pool.close().await;
        let admin_pool = PgPoolOptions::new()
            .max_connections(1)
            .connect(&self.admin_url)
            .await
            .expect("Failed to connect to PostgreSQL admin");
        let _ = sqlx::query(&format!(
            "DROP DATABASE IF EXISTS {} WITH (FORCE)",
            self.db_name
        ))
        .execute(&admin_pool)
        .await;
        self.db_name.clear(); // 标记已清理
    }
}

impl Drop for TestDb {
    fn drop(&mut self) {
        if self.db_name.is_empty() {
            return;
        }
        // 兜底：测试 panic 时仍尝试异步清理（需要当前 tokio runtime handle）
        let name = self.db_name.clone();
        let admin_url = self.admin_url.clone();
        if let Ok(handle) = tokio::runtime::Handle::try_current() {
            handle.spawn(async move {
                if let Ok(pool) = PgPoolOptions::new().max_connections(1).connect(&admin_url).await {
                    let _ = sqlx::query(&format!(
                        "DROP DATABASE IF EXISTS {name} WITH (FORCE)"
                    ))
                    .execute(&pool)
                    .await;
                }
            });
        }
    }
}

fn replace_database_in_url(url: &str, db_name: &str) -> String {
    // 简易实现：去掉路径部分追加新库名，保留 query 参数（正式实现用 url crate parse）。
    let (base, query) = match url.split_once('?') {
        Some((b, q)) => (b, Some(q)),
        None => (url, None),
    };
    let host_and_path = base.rsplit_once('/').map(|(h, _)| h).unwrap_or(base);
    match query {
        Some(q) => format!("{host_and_path}/{db_name}?{q}"),
        None => format!("{host_and_path}/{db_name}"),
    }
}
```

**关键点**：
- 数据库名 = `pid + AtomicU64` 唯一，同一测试二进制内并发测试**不会**冲突；每个测试独立建库/删库，天然并行安全（代价是每个测试跑一次迁移，可接受；如测试数量大可在 harness 层串行或共享迁移模板，但不得共享可写库）。
- 不再使用 `std::sync::Mutex` 试图“锁住测试”，因为 guard 在 setup 返回时就释放，无法保护测试执行阶段。
- 迁移使用 `sqlx::migrate!("../../migrations")`（统一迁移目录 `server/migrations/`），不要用 `include_str!("../../migrations/001_init.sql")`（该文件不存在且相对路径错误：从 `tests/test_helper.rs` 出发 `../../` 是 `crates/` 而非 `server/`）。
- `DROP DATABASE ... WITH (FORCE)` 需要 PostgreSQL 13+（CI 使用 postgres:16），避免其他连接占用导致删库失败；仍应在 `finish().await` 中先关闭 `pool`。
- 若本地 PostgreSQL 版本 < 13，可退回 `terminate backends` + `DROP DATABASE`。

### 2.3 测试用例用法

```rust
// telegrab-fx/tests/db/album.rs（需在 tests/db.rs 中以 mod 引用，或直接放 tests/db_album.rs）
mod test_helper;
use test_helper::TestDb;

#[tokio::test]
#[ignore] // 需要 PostgreSQL，cargo test -- --ignored 运行
async fn find_album_by_url_returns_album() {
    let db = TestDb::setup().await;

    sqlx::query("INSERT INTO album (url) VALUES ($1)")
        .bind("https://telegra.ph/test")
        .execute(&db.pool)
        .await
        .unwrap();

    let result = telegrab_fx::db::album::find_album_by_url(&db.pool, "https://telegra.ph/test")
        .await
        .unwrap();
    assert!(result.is_some());
    assert_eq!(result.unwrap().url, "https://telegra.ph/test");

    db.finish().await;
}
```

> Rust 只把 `tests/` 顶层文件作为独立集成测试 crate；若要使用 `tests/db/album.rs` 结构，需要 `tests/db.rs` 里 `mod db { mod album; }` 或在 Cargo 中配置。不要假设嵌套目录会自动成为测试目标。

### 2.4 并发与环境变量

- 并发安全：唯一库名 + 每测试独立 `TestDb`，不使用共享 database。
- 环境变量：
  ```bash
  # CI（postgres:16 service）
  export TELEGRAB_TEST_PG_URL="postgres://postgres:postgres@localhost:5432/postgres"
  # 本地开发（已授权 telegrab 角色 CREATEDB 时）
  # export TELEGRAB_TEST_PG_URL="postgres://telegrab:password@localhost:5432/postgres"
  ```
- 未设置使用默认值 `postgres://postgres:postgres@localhost:5432/postgres`；连接失败应当 fail fast（提示设置变量/启动 PG），不要静默 pass（否则 CI 形同虚设）。如本地无 PG，可将集成测试标记 `#[ignore]`，正常 `cargo test` 不运行即可。
- 权限：创建/删除数据库需要 `CREATEDB` 或 superuser 权限；CI 的 postgres 用户是 superuser，本地用户需授权或使用 postgres 账号。
- `TELEGRAB_TEST_REDIS_URL`（可选）：Garnet/Redis 缓存集成测试使用；未设置时测试直接 `return`（skip）。

### 2.5 迁移测试（新增）

在 `telegrab-fx/tests/migration.rs` 中至少覆盖：
1. 在所有迁移上执行 `sqlx::migrate!` 成功；
2. 迁移后在 album/pic/cbz/tag 表插入数据，`album_id` 外键级联删除和重命名约束正常；
3. 从迁移前旧 schema 的 fixture（用旧迁移 + 旧 SQL 数据）升级到 album 后数据完整；
4. 验证 `pic.album_id`/`cbz.album_id` 列存在，旧 `doc_id` 不存在；
5. 验证 TaskType jsonb 旧行在兼容策略下可读取（若此批未重命名 TaskType，构造旧 `docDownload` 行可反序列化）。

### 2.6 CI 集成（与现有 `.github/workflows/ci.yml` 对齐）

当前 CI server job 已有 `working-directory: server`、`postgres:16` service（`POSTGRES_PASSWORD/POSTGRES_USER/POSTGRES_DB=postgres`）和集成测试步骤。不需要另起一套：

```yaml
# 已有结构（不要照抄旧文档的错误命令）
jobs:
  server:
    defaults:
      run:
        working-directory: server
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_PASSWORD: postgres
          POSTGRES_USER: postgres
          POSTGRES_DB: postgres
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    steps:
      - name: Test (unit)
        run: cargo test --all-features
      - name: Test (integration)
        env:
          TELEGRAB_TEST_PG_URL: postgres://postgres:postgres@localhost:5432/postgres
        run: cargo test --all-features -- --ignored
```

可选：若希望 CI 运行 Garnet 缓存集成测试，可在 server job 增加 Garnet service 并设置 `TELEGRAB_TEST_REDIS_URL`；未配置时缓存集成测试必须自动 skip，不阻塞主 CI。

---

## 3. 各层测试详细设计

### 3.1 domain 层（`telegrab-domain`，零基础设施依赖）

domain 不依赖 `telegrab-model`（model 带 sqlx/async-graphql derive）。测试使用 domain 自带输入结构或原始字段，不构造数据库实体。

```rust
// telegrab-domain/src/album_rules.rs
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validate_telegra_url_accepts_valid_url() {
        assert!(validate_telegra_url("https://telegra.ph/sample-01-01").is_ok());
    }

    #[test]
    fn validate_telegra_url_rejects_invalid_url() {
        assert!(validate_telegra_url("https://example.com/sample").is_err());
    }

    #[test]
    fn is_duplicate_url_returns_true_when_url_exists() {
        assert!(is_duplicate_url("https://telegra.ph/test", Some("https://telegra.ph/test")));
    }

    #[test]
    fn parse_telegra_html_extracts_title_and_images() {
        // 相对于 src/album_rules.rs：../tests/fixtures/...
        let html = include_str!("../tests/fixtures/telegraph_sample.html");
        let parsed = parse_telegra_html(html).unwrap();
        assert_eq!(parsed.title, "My Manga");
        assert_eq!(parsed.pic_urls.len(), 5);
    }

    #[test]
    fn normalize_pagination_returns_explicit_limit_offset() {
        let w = normalize_pagination(2, 20);
        assert_eq!(w.limit, 20);
        assert_eq!(w.offset, 20);
    }
}
```

**fixture**：`telegrab-domain/tests/fixtures/telegraph_sample.html`（从真实 telegra.ph 页面保存的 HTML 样本，不含敏感信息）。用 `include_str!`/明确相对路径，避免依赖测试进程 cwd。

### 3.2 flows 层（纯计划单测 + 读取型真实 PG 集成）

flow 直接调用 fx/db 只读函数，不使用 `DbPort/FetchPort` trait。纯计划 flow 可以直接构造 domain/model 数据做单元测试；涉及数据库读取的 flow 用真实 PG 集成测试。

```rust
// telegrab-flows/src/parse_flow.rs
pub fn parse_album(album: &Album, html: &str) -> FlowResult<ParsePlan> {
    let parsed = parse_telegra_html(html)?;
    let title = parsed.title.unwrap_or_else(|| album.url.clone());
    Ok(ParsePlan {
        album_id: album.id,
        title,
        page_title: parsed.page_title,
        page_date: parsed.page_date,
        page_count: parsed.pic_urls.len() as i16,
        pic_urls: parsed.pic_urls,
    })
}
```

```rust
// telegrab-flows/tests/parse_flow.rs（cargo test，无需 PG）
#[test]
fn parse_album_builds_plan_from_fixture() {
    // 相对于 telegrab-flows/tests/parse_flow.rs：共享 domain fixtures
    let html = include_str!("../../telegrab-domain/tests/fixtures/telegraph_sample.html");
    let album = test_album(); // 使用普通 struct 构造 helper，不依赖 Default

    let plan = parse_album(&album, html).unwrap();
    assert_eq!(plan.title, "My Manga");
    assert_eq!(plan.pic_urls.len(), 5);
}

#[test]
fn parse_album_rejects_non_telegraph_html() {
    let album = test_album();
    assert!(parse_album(&album, "<html></html>").is_err());
}
```

**读取型 flow（如 `album_flow::import_album(pool, url)`）** 用 `TestDb`（真实 PG）集成测试：

```rust
// telegrab-flows/tests/album_flow.rs（#[ignore] + 真实 PG）
#[tokio::test]
#[ignore]
async fn import_album_returns_existing_for_duplicate_url() {
    let db = TestDb::setup().await;
    sqlx::query("INSERT INTO album (url) VALUES ($1)")
        .bind("https://telegra.ph/test")
        .execute(&db.pool)
        .await
        .unwrap();

    let decision = import_album(&db.pool, "https://telegra.ph/test").await.unwrap();
    assert!(matches!(decision, ImportDecision::Existing(_)));

    db.finish().await;
}

#[tokio::test]
#[ignore]
async fn import_album_returns_create_for_new_url() {
    let db = TestDb::setup().await;
    let decision = import_album(&db.pool, "https://telegra.ph/new").await.unwrap();
    assert!(matches!(decision, ImportDecision::Create { .. }));
    let cnt: i64 = sqlx::query_scalar("SELECT count(*) FROM album")
        .fetch_one(&db.pool)
        .await
        .unwrap();
    assert_eq!(cnt, 0); // flow 不持久化
    db.finish().await;
}
```

**注意**：
- 上述测试同时验证了 DFE 约束“flow 不持久化”（`cnt == 0`），api 测试再验证写库。
- 测试数据构造 helper 使用普通字段赋值或 builder，不依赖实体 `Default`（当前 `Doc` 未 derive `Default`）。
- 不定义 `DbPort/FetchPort`/`RealPorts/MockDb`/`MockFetch`；如未来确需 mock，只针对真的外部边界（如 `FX_FETCH` 可由 `HttpClientManager` 指向 mockito），不要复制整套 CRUD trait。

### 3.3 fx/db 层（真实 PostgreSQL，临时建删）

见第 2 节。每个 fx 函数/关键 SQL 路径写集成测试，用 `TestDb::setup()` / `finish()` 包裹；注意测试 `status >= 2` 过滤、`ON CONFLICT`、`LEFT JOIN cbz`、`ALBUM` 表/`album_id` 列。

```rust
#[tokio::test]
#[ignore]
async fn create_returns_album_with_url_and_status_0() {
    let db = TestDb::setup().await;
    let result = telegrab_fx::db::album::insert_album(&db.pool, "https://telegra.ph/test")
        .await
        .unwrap();
    assert_eq!(result.url, "https://telegra.ph/test");
    assert_eq!(result.status, 0);
    db.finish().await;
}

#[tokio::test]
#[ignore]
async fn update_persists_all_fields() {
    let db = TestDb::setup().await;
    let created = telegrab_fx::db::album::insert_album(&db.pool, "https://telegra.ph/test")
        .await
        .unwrap();
    let updated = telegrab_fx::db::album::update_album_by_id(
        &db.pool,
        created.id,
        UpdateAlbumReq { title: Some("New Title".into()), ..test_update_req() },
    )
    .await
    .unwrap();
    assert_eq!(updated.title.as_deref(), Some("New Title"));
    db.finish().await;
}
```

### 3.4 fx/fetch 层（mockito 本地 server，普通 `cargo test`）

fx/fetch 不依赖 PostgreSQL，使用 mockito 本地 HTTP server 即可，无需 `#[ignore]`：

```rust
// telegrab-fx/tests/fetch/grab.rs
use mockito::Server;

#[tokio::test]
async fn grab_page_returns_html() {
    let mut server = Server::new_async().await;
    let _m = server.mock("GET", "/sample-01-01")
        .with_status(200)
        .with_header("content-type", "text/html")
        .with_body(include_str!("fixtures/telegraph_sample.html"))
        .create_async().await;

    let client = HttpClientManager::new_for_test(...); // 指向 server.url() 或直接传 URL
    let html = client.grab_page(&format!("{}/sample-01-01", server.url())).await.unwrap();
    assert!(html.contains("My Manga"));
}

#[tokio::test]
async fn grab_page_returns_error_on_404() {
    let mut server = Server::new_async().await;
    let _m = server.mock("GET", "/missing").with_status(404).create_async().await;
    let client = HttpClientManager::new_for_test(...);
    let result = client.grab_page(&format!("{}/missing", server.url())).await;
    assert!(result.is_err());
}
```

> 注意当前 mockito API 版本以实际依赖为准（0.34 使用 `MockServer::new` / `mock`；新版本为 `Server::new_async`），落地时按 Cargo.lock 选择一种并保持统一。`HttpClientManager` 若当前没有接受自定义 base URL 的构造函数，可对解析/请求函数直接传入 server URL 或增加 test 构造函数，不要为此引入额外网络。

### 3.5 fx/cache 层（可选缓存）

- 单元测试（`cargo test`）：使用 `CacheBackend::Disabled`/测试用内存 fake 验证：
  - 空 URL 配置 → 禁用且调用为 no-op；
  - 连接失败/超时 → fail-open 降级，不返回业务错误；
  - key 版本命名空间、TTL、序列化失败回退删除；
  - api 读穿命中/未命中、写后版本递增导致旧 key 不再被读取。
- 可选 Garnet 集成测试（`#[ignore]` + `TELEGRAB_TEST_REDIS_URL` 未设置时 skip）：`PING`、JSON set/get/expire、版本递增、断线重连/熔断；不配置 Garnet 时不影响 `cargo test`/CI。

### 3.6 api 层（完整 `AppState` + 真实 PG）

当前应用入口是 `startup::app(state: AppState)`，不是 `schema::routes()`；测试需构造完整 `AppState`（或提供 `#[cfg(test)] TestAppBuilder`）。GraphQL endpoint 是 `/graphql`，mutation 是 `addAlbum(input: CreateAlbumInput!)`（不是 `importAlbum`），请求方式如下：

```rust
// telegrab-api/tests/api/album.rs
mod test_helper;
use axum::body::Body;
use axum::http::Request;
use tower::ServiceExt;
use test_helper::TestDb;

async fn setup_test_app() -> (axum::Router, TestDb) {
    let db = TestDb::setup().await;
    let state = test_state(&db.pool).await; // 构造 AppState：临时 pic_dir/cbz_dir、QueueState、GracefulShutdown、HttpClientManager、admin_token=None
    (telegrab_api::startup::app(state), db)
}

#[tokio::test]
#[ignore]
async fn add_album_mutation_creates_album() {
    let (app, db) = setup_test_app().await;

    let response = app
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/graphql")
                .header("content-type", "application/json")
                .body(Body::from(serde_json::json!({
                    "query": "mutation { addAlbum(input: { url: \"https://telegra.ph/test\" }) { album { id status url albumId } duplicated } }"
                }).to_string()))
                .unwrap(),
        )
        .await
        .unwrap();

    let body = axum::body::to_bytes(response.into_body(), usize::MAX).await.unwrap();
    let json: serde_json::Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(json["data"]["addAlbum"]["duplicated"], false);
    assert_eq!(json["data"]["addAlbum"]["album"]["status"], 0);
    // 调 flow 决策后由 api 持久化 + 入队 HtmlParse，可进一步断言 DB 行与 task 队列
    db.finish().await;
}
```

**API 测试注意**：
- `AppState` 需要临时目录（`tempfile::TempDir` 保持到测试结束），避免污染 `server/data/`。
- 测试 admin token 关闭（`admin_token: None`）与开启两种情况；mutation 需带 `X-Admin-Token` 当开启时。
- 队列中的 `HtmlParse` 不要真正启动 worker 访问网络；api 测试可只断言任务已入队（`QueueState::get_tasks`/DB task 行），或注入禁用的 worker 配置。
- 若测试 `albumList`，使用 `addAlbum`/直接 SQL 准备数据后断言分页、排序、`totalPages`、无 keyword 过滤。
- 测试成功后 `db.finish().await`；如有队列/spawn 任务，先关闭/shutdown 再 finish。

### 3.7 task 层（已有，保持并扩展）

`telegrab-task/tests/queue.rs` 已有纯内存测试，保持并增加：
- 去重（pending/active/persist 三层，按 TaskType 的 target key）与并发 enqueue 竞争；
- CAS 状态转换（Pending→Processing 只成功一次）；
- 超时/取消/重试状态转换（使用可控 clock/tokio pause 或短超时）；
- cleanup 对 Completed/Failed/Cancelled/Dead 的策略；
- worker 调 flow/fx 的集成可用 test 替身或真实 `TestDb`（按需 `#[ignore]`）。

### 3.8 OPDS / 前端相关测试

- OPDS 集成测试：构造 status=0/1/2/3 的 Album，断言 feed 仅包含 status>=2（**必须覆盖 status=3**），v1/v2 路径、标签/搜索/分页正确。
- 前端：`pnpm relay` 后 `pnpm build`（含 `relay-compiler --validate && tsc -b && vite build`）；新的 `albumList` 查询与 `albumId` 字段必须由 schema 同步 + 类型检查覆盖。可选增加组件级测试，但非本阶段阻塞项。

---

## 4. 测试目录结构

```
server/
├── migrations/                            # 统一迁移目录（YYYYMMDDHHMMSS_*.sql，含 rename_doc_to_album）
└── crates/
    ├── telegrab-domain/
    │   ├── src/
    │   │   ├── album_rules.rs            # #[cfg(test)] mod tests
    │   │   ├── tag_rules.rs
    │   │   ├── pagination.rs
    │   │   ├── download_rules.rs
    │   │   └── task_rules.rs
    │   └── tests/
    │       └── fixtures/telegraph_sample.html
    │
    ├── telegrab-fx/
    │   ├── src/{db,archive,fetch,cache}/
    │   └── tests/
    │       ├── test_helper.rs            # TestDb (唯一库名 + RAII)
    │       ├── fixtures/
    │       │   └── telegraph_sample.html
    │       ├── db_album.rs / db_pic.rs / db_tag.rs / db_cbz.rs / db_task.rs
    │       ├── migration.rs
    │       ├── fetch_grab.rs / fetch_download.rs
    │       └── cache_unit.rs / cache_garnet.rs（可选 ignored）
    │
    ├── telegrab-flows/
    │   ├── src/
    │   │   ├── album_flow.rs
    │   │   ├── parse_flow.rs
    │   │   ├── download_flow.rs
    │   │   ├── tag_flow.rs
    │   │   └── task_flow.rs
    │   └── tests/
    │       ├── parse_flow.rs            # 纯计划单测
    │       ├── download_flow.rs
    │       ├── album_flow_db.rs         # #[ignore] 真实 PG
    │       └── test_helper.rs           # 复用/抽取公共 fixture helper crate 或复制精简版
    │
    ├── telegrab-api/
    │   ├── src/...
    │   └── tests/
    │       ├── test_helper.rs
    │       ├── album.rs                 # GraphQL mutation/query 测试
    │       ├── album_list.rs            # albumList offset 测试
    │       ├── tag.rs
    │       ├── task.rs
    │       └── opds.rs
    │
    └── telegrab-task/
        └── tests/queue.rs               # 已有，扩展
```

> `telegrab-model` 不单独放测试；其序列化/枚举映射测试可放在 model 内 `#[cfg(test)]` 或由 fx/api 集成测试覆盖。

---

## 5. dev-dependencies

```toml
# workspace Cargo.toml [workspace.dependencies]
mockito = "1"            # 按 Cargo.lock 实际解析版本锁定；0.34 也可
tempfile = "3"
tower = { version = "0.5", features = ["util"] }  # ServiceExt::oneshot
# 缓存可选集成测试使用 redis/rdb 客户端（与生产同一 crate）；内存 fake 单测不需要外部服务
# 不强制 testcontainers；如需 Docker 可选 testcontainers
```

> 依赖版本以 `Cargo.lock` 为准，新增前先检查 workspace 已有版本避免重复；mockito 示例以实际版本 API 为准。

---

## 6. 测试执行

| 命令 | 运行范围 | 需要 PG | 联网 | 预计耗时 |
|---|---|---|---|---|
| `cargo test --all-features` | domain + 纯计划 flows + fx/fetch mockito + fx/archive tempfile + fx/cache fake + task（单元） | 否 | 否 | 秒级 |
| `cargo test --all-features -- --ignored` | fx/db + 读取型 flows + migration + api + 可选 cache Garnet | 是 | 否 | 十秒~分钟级 |
| `.github/workflows/ci.yml` | 上述两步 + 现有 Postgres service + schema sync check | CI 自动 | 否 | 现行 CI 时延 |

**前置条件（集成测试）**：
```bash
# 确保 PostgreSQL 运行在 localhost:5432（CI 由 postgres:16 service 提供）
export TELEGRAB_TEST_PG_URL="postgres://postgres:postgres@localhost:5432/postgres"
cargo test --all-features -- --ignored
```

CI 配置直接沿用现有 `.github/workflows/ci.yml`（server job 已有 Postgres service、`working-directory: server`、integration test step、Schema sync check），不要回退成旧文档中未安装工具/错误参数的命令。

---

## 7. 与 DFE 改造的关系

测试方案与改造步骤的依赖关系（与业务建模 §8 一致）：

| DFE 改造步骤 | 测试产出 |
|---|---|
| 第 1 步：文档评审 | 确认验收口径与风险清单 |
| 第 2 步：迁移准备（`server/migrations/` 集中 + 备份/回滚） | migration 测试 + 现有行为 characterization 测试 |
| 第 3 步：album 命名迁移（DB/代码/GraphQL/前端） | 迁移 SQL 测试、`rg` 残留检查、前端 `pnpm relay && pnpm build` |
| 第 4 步：crate/目录重组 | domain 单元测试 + `cargo test --all-features` 全绿 |
| 第 5 步：逐流程迁移 | 每个流程迁出时同步补 fx/db + api 集成测试；先只读 5/5b/8，再 4/6/7，最后 1a/1b/2a/2b/3 |
| 第 6 步：可选缓存层 | cache fake 单测 + api 读穿/失效测试 + 可选 Garnet 集成测试 |
| 第 7 步：基础设施其余项 | systemd/健康检查/CI/日志相关验证 |

**建议**：domain 规则与 characterization 测试在 album 迁移前就写，覆盖现有 `parse_telegraph_post`、archive/parser/tag_suggestion 行为；不要等所有 DFE 改造完成才引入测试，否则大改没有安全网。
