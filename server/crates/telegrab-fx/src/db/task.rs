//! Task persistence: queue rows survive restarts.
//!
//! Enqueue writes a row; every status transition updates it. On startup the
//! app resets `Processing` rows to `Pending` and re-enqueues them, and seeds
//! recent finished rows as history.

use sqlx::{query, query_as};
use sqlx_postgres::PgPool;
use telegrab_model::entity::task::{Task, TaskStatus};

fn status_to_str(status: TaskStatus) -> &'static str {
    match status {
        TaskStatus::Pending => "Pending",
        TaskStatus::Processing => "Processing",
        TaskStatus::Completed => "Completed",
        TaskStatus::Failed => "Failed",
        TaskStatus::Cancelled => "Cancelled",
    }
}

fn status_from_str(s: &str) -> Option<TaskStatus> {
    match s {
        "Pending" | "pending" => Some(TaskStatus::Pending),
        "Processing" | "processing" => Some(TaskStatus::Processing),
        "Completed" | "completed" => Some(TaskStatus::Completed),
        "Failed" | "failed" => Some(TaskStatus::Failed),
        "Cancelled" | "cancelled" => Some(TaskStatus::Cancelled),
        other => {
            tracing::warn!("unknown task status {other}");
            None
        }
    }
}

#[derive(sqlx::FromRow)]
struct TaskRow {
    id: uuid::Uuid,
    task_type: serde_json::Value,
    status: String,
    created_at: time::OffsetDateTime,
    started_at: Option<time::OffsetDateTime>,
    completed_at: Option<time::OffsetDateTime>,
    result: Option<String>,
    error: Option<String>,
    retry_count: i32,
    max_retries: i32,
}

impl TryFrom<TaskRow> for Task {
    type Error = serde_json::Error;

    fn try_from(row: TaskRow) -> Result<Self, Self::Error> {
        let status = status_from_str(&row.status).ok_or_else(|| {
            serde_json::Error::io(std::io::Error::new(
                std::io::ErrorKind::InvalidData,
                format!("unknown task status {}", row.status),
            ))
        })?;
        Ok(Self {
            id: row.id.to_string(),
            task_type: serde_json::from_value(row.task_type)?,
            status,
            created_at: row.created_at,
            started_at: row.started_at,
            completed_at: row.completed_at,
            result: row.result,
            error: row.error,
            retry_count: row.retry_count.max(0) as u32,
            max_retries: row.max_retries.max(0) as u32,
        })
    }
}

/// Insert a newly enqueued task.
pub async fn insert(pool: &PgPool, task: &Task) -> Result<(), sqlx::Error> {
    let task_type = serde_json::to_value(&task.task_type).expect("task_type serializes");
    query(
        "INSERT INTO task (id, task_type, status, created_at, started_at, completed_at, result, error, retry_count, max_retries)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO NOTHING",
    )
    .bind(task.id.parse::<uuid::Uuid>().expect("task id is a uuid"))
    .bind(task_type)
    .bind(status_to_str(task.status))
    .bind(task.created_at)
    .bind(task.started_at)
    .bind(task.completed_at)
    .bind(&task.result)
    .bind(&task.error)
    .bind(task.retry_count as i32)
    .bind(task.max_retries as i32)
    .execute(pool)
    .await?;
    Ok(())
}

/// Persist the mutable state of a task (status, timestamps, result, error).
pub async fn update_state(pool: &PgPool, task: &Task) -> Result<(), sqlx::Error> {
    query(
        "UPDATE task
         SET status = $2, started_at = $3, completed_at = $4, result = $5, error = $6,
             retry_count = $7
         WHERE id = $1",
    )
    .bind(task.id.parse::<uuid::Uuid>().expect("task id is a uuid"))
    .bind(status_to_str(task.status))
    .bind(task.started_at)
    .bind(task.completed_at)
    .bind(&task.result)
    .bind(&task.error)
    .bind(task.retry_count as i32)
    .execute(pool)
    .await?;
    Ok(())
}

/// Load a single task row by id.
pub async fn find_by_id(pool: &PgPool, task_id: &str) -> Result<Option<Task>, sqlx::Error> {
    let Ok(uuid) = task_id.parse::<uuid::Uuid>() else {
        return Ok(None);
    };
    let row = query_as::<_, TaskRow>("SELECT * FROM task WHERE id = $1")
        .bind(uuid)
        .fetch_optional(pool)
        .await?;
    Ok(row.and_then(|r| Task::try_from(r).ok()))
}

/// Reset all `Processing` rows to `Pending` — run once at startup.
pub async fn reset_processing(pool: &PgPool) -> Result<u64, sqlx::Error> {
    let result = query("UPDATE task SET status = 'Pending' WHERE status = 'Processing'")
        .execute(pool)
        .await?;
    Ok(result.rows_affected())
}

/// Load all open tasks (Pending + Processing). Call after [`reset_processing`].
pub async fn find_open(pool: &PgPool) -> Result<Vec<Task>, sqlx::Error> {
    let rows = query_as::<_, TaskRow>(
        "SELECT * FROM task WHERE status IN ('Pending', 'Processing') ORDER BY created_at",
    )
    .fetch_all(pool)
    .await?;
    Ok(decode_all(rows))
}

/// Load the most recent finished tasks as restart history.
pub async fn find_recent_finished(pool: &PgPool, limit: i64) -> Result<Vec<Task>, sqlx::Error> {
    let rows = query_as::<_, TaskRow>(
        "SELECT * FROM task WHERE status IN ('Completed', 'Failed', 'Cancelled')
         ORDER BY completed_at DESC NULLS LAST LIMIT $1",
    )
    .bind(limit)
    .fetch_all(pool)
    .await?;
    Ok(decode_all(rows))
}

/// Rows that fail to decode (e.g. hand-edited task_type) are skipped with a
/// warning instead of failing the whole recovery.
fn decode_all(rows: Vec<TaskRow>) -> Vec<Task> {
    rows.into_iter()
        .filter_map(|row| match Task::try_from(row) {
            Ok(task) => Some(task),
            Err(e) => {
                tracing::warn!("skipping undecodable persisted task row: {e}");
                None
            }
        })
        .collect()
}

/// Delete tasks by id (used by cleanup).
pub async fn delete_by_ids(pool: &PgPool, ids: &[String]) -> Result<u64, sqlx::Error> {
    if ids.is_empty() {
        return Ok(0);
    }
    let uuids: Vec<uuid::Uuid> = ids
        .iter()
        .map(|s| s.parse().expect("task id is a uuid"))
        .collect();
    let result = query("DELETE FROM task WHERE id = ANY($1)")
        .bind(&uuids)
        .execute(pool)
        .await?;
    Ok(result.rows_affected())
}

/// Delete the oldest completed tasks beyond `keep_recent` (mirrors the
/// in-memory cleanup policy).
pub async fn prune_completed(pool: &PgPool, keep_recent: i64) -> Result<u64, sqlx::Error> {
    let result = query(
        "DELETE FROM task
         WHERE status = 'Completed' AND id IN (
             SELECT id FROM task WHERE status = 'Completed'
             ORDER BY created_at DESC OFFSET $1
         )",
    )
    .bind(keep_recent)
    .execute(pool)
    .await?;
    Ok(result.rows_affected())
}
