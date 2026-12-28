//! Startup rehydration: bring persisted tasks back into the live queue.
//!
//! Semantics (see docs/plans/feature-plan.md, M1 task persistence):
//! 1. `Processing` rows are reset to `Pending` (crashed mid-run) and re-run;
//!    re-running must be idempotent — pic downloads skip existing files.
//! 2. All open tasks are re-enqueued (memory only; rows already exist).
//! 3. Recent finished tasks are seeded into the store as visible history.

use crate::queue::QueueState;
use sqlx_postgres::PgPool;
use telegrab_fx::db::task as task_repo;

/// Returns the number of re-enqueued open tasks.
pub async fn rehydrate(
    queue_state: &QueueState,
    pool: &PgPool,
    history_limit: usize,
) -> Result<usize, sqlx::Error> {
    let reset = task_repo::reset_processing(pool).await?;
    if reset > 0 {
        tracing::info!(
            "reset {} interrupted task(s) from Processing to Pending",
            reset
        );
    }

    let open_tasks = task_repo::find_open(pool).await?;
    let requeued = open_tasks.len();
    let now = time::OffsetDateTime::now_utc();
    for mut task in open_tasks {
        if let Some(next_run_at) = task.next_run_at
            && next_run_at > now
        {
            let delay =
                std::time::Duration::from_secs((next_run_at - now).whole_seconds().max(0) as u64);
            let queue_state = queue_state.clone();
            tokio::spawn(async move {
                tokio::time::sleep(delay).await;
                task.next_run_at = None;
                queue_state.push_memory(task).await;
            });
        } else {
            task.next_run_at = None;
            queue_state.push_memory(task).await;
        }
    }
    if requeued > 0 {
        tracing::info!("rehydrated {} open task(s) from database", requeued);
    }

    let history = task_repo::find_recent_finished(pool, history_limit as i64).await?;
    if !history.is_empty() {
        tracing::info!("loaded {} finished task(s) as history", history.len());
        for task in history {
            queue_state.seed_history(task).await;
        }
    }

    Ok(requeued)
}
