use crate::configuration::Settings;
use sqlx_postgres::{PgPool, PgPoolOptions};
use std::sync::Arc;
use std::time::Duration;
use telegrab_fx::cache::CacheClient;
use telegrab_fx::fetch::HttpClientManager;
use telegrab_task::QueueState;
use telegrab_task::graceful::GracefulShutdown;

#[derive(Debug, Clone)]
pub struct AppState {
    pub queue_state: Arc<QueueState>,
    pub shutdown: Arc<GracefulShutdown>,
    pub db_pool: PgPool,
    pub http_client: HttpClientManager,
    pub cache: CacheClient,
    pub base_url: String,
    pub pic_dir: Arc<String>,
    pub cbz_dir: Arc<String>,
    /// Effective admin token; None means authentication is disabled
    pub admin_token: Option<String>,
}

impl AppState {
    pub async fn build(configuration: &Settings) -> crate::Result<Self> {
        let db_pool = PgPoolOptions::new()
            .acquire_timeout(Duration::from_secs(5))
            .max_connections(configuration.database.max_connections)
            .min_connections(configuration.database.min_connections)
            .connect_with(configuration.database.with_db())
            .await?;
        let queue_state = Arc::new(
            QueueState::with_pool(configuration.worker.max_total_tasks, Some(db_pool.clone()))
                .with_concurrency_limits(configuration.worker.concurrency.to_limits()),
        );
        let shutdown = Arc::new(GracefulShutdown::new());

        let http_client = HttpClientManager::new(Some(configuration.http_client.clone()));
        let cache = CacheClient::new(configuration.cache.clone()).await;

        if configuration.database.auto_migrate {
            sqlx::migrate!("../../migrations")
                .run(&db_pool)
                .await
                .map_err(crate::Error::msg)?;
        }

        Ok(Self {
            queue_state,
            shutdown,
            db_pool,
            http_client,
            cache,
            base_url: configuration.application.base_url.clone(),
            pic_dir: Arc::new(configuration.pic_dir.clone()),
            cbz_dir: Arc::new(configuration.cbz_dir.clone()),
            admin_token: configuration.auth.effective_token().map(str::to_string),
        })
    }
}
