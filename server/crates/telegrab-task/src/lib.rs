//! telegrab-task — task runtime for telegrab.
//!
//! Owns the queue state, the worker pool and the CBZ filesystem monitor,
//! fully decoupled from the HTTP server (`telegrab` crate). The server
//! builds a [`TaskContext`] from its `AppState` and hands it to the
//! spawn functions.

pub mod error;
pub mod graceful;
pub mod persist;
pub mod queue;
pub mod watcher;
pub mod worker;

pub use error::{Error, Result};
pub use queue::{QueueState, TaskKind};
pub use watcher::{setup_fs_monitor, stop_fs_monitor};
pub use worker::{start_auto_cleanup_task, start_background_workers};

use crate::graceful::GracefulShutdown;
use sqlx_postgres::PgPool;
use std::sync::Arc;
use telegrab_fx::cache::CacheClient;
use telegrab_fx::fetch::HttpClientManager;
use tokio::sync::Mutex;

/// Everything the workers need, deliberately decoupled from the HTTP
/// server's `AppState`: the queue, shutdown handle, shared HTTP client,
/// DB pool and storage paths.
#[derive(Debug, Clone)]
pub struct TaskContext {
    pub queue_state: Arc<QueueState>,
    pub shutdown: Arc<GracefulShutdown>,
    pub http_client: HttpClientManager,
    pub db_pool: PgPool,
    pub cache: CacheClient,
    pub pic_dir: Arc<String>,
    pub cbz_dir: Arc<String>,
    /// Slot keeping the `notify` watcher alive; filled by
    /// [`watcher::setup_fs_monitor`].
    pub fs_watcher: Arc<Mutex<Option<notify::RecommendedWatcher>>>,
}

impl TaskContext {
    pub fn new(
        queue_state: Arc<QueueState>,
        shutdown: Arc<GracefulShutdown>,
        http_client: HttpClientManager,
        db_pool: PgPool,
        cache: CacheClient,
        pic_dir: Arc<String>,
        cbz_dir: Arc<String>,
    ) -> Self {
        Self {
            queue_state,
            shutdown,
            http_client,
            db_pool,
            cache,
            pic_dir,
            cbz_dir,
            fs_watcher: Arc::new(Mutex::new(None)),
        }
    }
}
