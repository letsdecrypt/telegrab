use sqlx::postgres::{PgPool, PgPoolOptions};
use std::sync::atomic::{AtomicU64, Ordering};
use url::Url;

static DB_SEQ: AtomicU64 = AtomicU64::new(0);

fn test_pg_admin_url() -> String {
    std::env::var("TELEGRAB_TEST_PG_URL")
        .unwrap_or_else(|_| "postgres://postgres:postgres@localhost:5432/postgres".into())
}

fn url_with_database(admin_url: &str, db_name: &str) -> String {
    let mut parsed = Url::parse(admin_url).expect("TELEGRAB_TEST_PG_URL must be a valid URL");
    parsed.set_path(&format!("/{db_name}"));
    parsed.to_string()
}

/// Temporary PostgreSQL database for integration tests.
///
/// Each database gets a unique name (`pid + counter`) so tests can run in
/// parallel. Call [`TestDb::finish`] at the end of a test; `Drop` is a
/// best-effort cleanup fallback for panics.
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
            .expect(
                "Failed to connect to PostgreSQL admin. Set TELEGRAB_TEST_PG_URL or start local PG",
            );

        let db_name = format!(
            "telegrab_test_{}_{}",
            std::process::id(),
            DB_SEQ.fetch_add(1, Ordering::Relaxed)
        );

        let _ = sqlx::query(sqlx::AssertSqlSafe(format!(
            "DROP DATABASE IF EXISTS {db_name} WITH (FORCE)"
        )))
        .execute(&admin_pool)
        .await;
        sqlx::query(sqlx::AssertSqlSafe(format!("CREATE DATABASE {db_name}")))
            .execute(&admin_pool)
            .await
            .expect("Failed to create test database");

        let test_url = url_with_database(&admin_url, &db_name);
        let pool = PgPoolOptions::new()
            .max_connections(5)
            .connect(&test_url)
            .await
            .expect("Failed to connect to test database");

        sqlx::migrate!("../../migrations")
            .run(&pool)
            .await
            .expect("Failed to run migrations");

        Self {
            pool,
            db_name,
            admin_url,
        }
    }

    pub async fn finish(mut self) {
        self.pool.close().await;
        self.drop_database().await;
        self.db_name.clear();
    }

    async fn drop_database(&self) {
        if self.db_name.is_empty() {
            return;
        }
        let admin_url = self.admin_url.clone();
        let db_name = self.db_name.clone();
        let admin_pool = PgPoolOptions::new()
            .max_connections(1)
            .connect(&admin_url)
            .await
            .expect("Failed to connect to PostgreSQL admin");
        let _ = sqlx::query(sqlx::AssertSqlSafe(format!(
            "DROP DATABASE IF EXISTS {db_name} WITH (FORCE)"
        )))
        .execute(&admin_pool)
        .await;
    }
}

impl Drop for TestDb {
    fn drop(&mut self) {
        if self.db_name.is_empty() {
            return;
        }
        let name = self.db_name.clone();
        let admin_url = self.admin_url.clone();
        if let Ok(handle) = tokio::runtime::Handle::try_current() {
            handle.spawn(async move {
                if let Ok(pool) = PgPoolOptions::new()
                    .max_connections(1)
                    .connect(&admin_url)
                    .await
                {
                    let _ = sqlx::query(sqlx::AssertSqlSafe(format!(
                        "DROP DATABASE IF EXISTS {name} WITH (FORCE)"
                    )))
                    .execute(&pool)
                    .await;
                }
            });
        }
    }
}
