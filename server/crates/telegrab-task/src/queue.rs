//! In-memory task queue shared by workers and the GraphQL API.
//!
//! Mirrors [`telegrab_model::entity::task::Task`]; persistence is planned as
//! part of M1 (see docs/plans/feature-plan.md).

use dashmap::DashMap;
use std::collections::{HashMap, VecDeque};
use std::sync::Arc;
use std::time::Duration;
use telegrab_model::entity::task::{ActiveTaskInfo, QueueEvent, Task, TaskStatus, TaskType};
use time::OffsetDateTime;
use tokio::sync::{Mutex as AsyncMutex, Notify, RwLock, broadcast};

#[derive(Debug, Clone)]
pub struct QueueState {
    pub tasks: Arc<RwLock<VecDeque<Task>>>,
    pub active_tasks: Arc<DashMap<String, ActiveTaskInfo>>,
    pub task_store: Arc<DashMap<String, Task>>,
    pub sender: broadcast::Sender<QueueEvent>,
    pub notify: Arc<Notify>,
    pub max_total_tasks: usize,
    /// When set, every enqueue / state transition / cleanup is persisted so
    /// the queue survives restarts (see `rehydrate`).
    db_pool: Option<sqlx_postgres::PgPool>,
    /// Serializes enqueue check+insert to prevent concurrent duplicate jobs.
    enqueue_lock: Arc<AsyncMutex<()>>,
    concurrency_limits: Arc<HashMap<TaskKind, usize>>,
    reserved_counts: Arc<DashMap<TaskKind, usize>>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum TaskKind {
    HtmlParse,
    HtmlParseAll,
    DocDownload,
    CbzArchive,
    RemoveCbz,
    ScanDir,
    FSCbzAdded,
    FSCbzRemoved,
    PicDownload,
}

impl TaskKind {
    pub fn from_type(task_type: &TaskType) -> Self {
        match task_type {
            TaskType::HtmlParse { .. } => Self::HtmlParse,
            TaskType::HtmlParseAll => Self::HtmlParseAll,
            TaskType::DocDownload { .. } => Self::DocDownload,
            TaskType::CbzArchive { .. } => Self::CbzArchive,
            TaskType::RemoveCbz { .. } => Self::RemoveCbz,
            TaskType::ScanDir => Self::ScanDir,
            TaskType::FSCbzAdded { .. } => Self::FSCbzAdded,
            TaskType::FSCbzRemoved { .. } => Self::FSCbzRemoved,
            TaskType::PicDownload { .. } => Self::PicDownload,
        }
    }

    const PRIORITY: [TaskKind; 9] = [
        TaskKind::HtmlParse,
        TaskKind::HtmlParseAll,
        TaskKind::DocDownload,
        TaskKind::CbzArchive,
        TaskKind::RemoveCbz,
        TaskKind::FSCbzAdded,
        TaskKind::FSCbzRemoved,
        TaskKind::ScanDir,
        TaskKind::PicDownload,
    ];

    fn default_limit(self) -> usize {
        match self {
            Self::HtmlParse => 2,
            Self::HtmlParseAll => 1,
            Self::DocDownload => 2,
            Self::PicDownload => 10,
            Self::CbzArchive => 1,
            Self::ScanDir => 1,
            Self::RemoveCbz => 2,
            Self::FSCbzAdded => 2,
            Self::FSCbzRemoved => 2,
        }
    }
}

fn default_concurrency_limits() -> HashMap<TaskKind, usize> {
    [
        TaskKind::HtmlParse,
        TaskKind::HtmlParseAll,
        TaskKind::DocDownload,
        TaskKind::PicDownload,
        TaskKind::CbzArchive,
        TaskKind::ScanDir,
        TaskKind::RemoveCbz,
        TaskKind::FSCbzAdded,
        TaskKind::FSCbzRemoved,
    ]
    .into_iter()
    .map(|kind| (kind, kind.default_limit()))
    .collect()
}

fn dedup_key(task_type: &TaskType) -> String {
    match task_type {
        TaskType::HtmlParse { id } => format!("html_parse:{id}"),
        TaskType::HtmlParseAll => "html_parse_all".to_string(),
        TaskType::DocDownload { id } => format!("doc_download:{id}"),
        TaskType::PicDownload { id } => format!("pic_download:{id}"),
        TaskType::CbzArchive { id } => format!("cbz_archive:{id}"),
        TaskType::ScanDir => "scan_dir".to_string(),
        TaskType::RemoveCbz { id } => format!("remove_cbz:{id}"),
        TaskType::FSCbzAdded { path } => format!("fs_cbz_added:{path}"),
        TaskType::FSCbzRemoved { path } => format!("fs_cbz_removed:{path}"),
    }
}

fn allowed_transition(from: TaskStatus, to: TaskStatus) -> bool {
    if from == to {
        return true;
    }
    matches!(
        (from, to),
        (TaskStatus::Pending, TaskStatus::Processing)
            | (TaskStatus::Pending, TaskStatus::Cancelled)
            | (TaskStatus::Processing, TaskStatus::Completed)
            | (TaskStatus::Processing, TaskStatus::Failed)
            | (TaskStatus::Processing, TaskStatus::Pending)
            | (TaskStatus::Failed, TaskStatus::Pending)
            | (TaskStatus::Cancelled, TaskStatus::Pending)
    )
}

impl Default for QueueState {
    fn default() -> Self {
        Self::new(1000)
    }
}

impl QueueState {
    pub fn new(max_total_tasks: usize) -> Self {
        Self::with_pool(max_total_tasks, None)
    }

    pub fn with_pool(max_total_tasks: usize, db_pool: Option<sqlx_postgres::PgPool>) -> Self {
        let (sender, _) = broadcast::channel(1024);
        Self {
            tasks: Arc::new(RwLock::new(VecDeque::new())),
            active_tasks: Arc::new(DashMap::new()),
            task_store: Arc::new(DashMap::new()),
            sender,
            notify: Arc::new(Notify::new()),
            max_total_tasks,
            db_pool,
            enqueue_lock: Arc::new(AsyncMutex::new(())),
            concurrency_limits: Arc::new(default_concurrency_limits()),
            reserved_counts: Arc::new(DashMap::new()),
        }
    }

    pub fn with_concurrency_limits(mut self, limits: HashMap<TaskKind, usize>) -> Self {
        self.concurrency_limits = Arc::new(limits);
        self
    }

    pub fn release_task_kind(&self, kind: TaskKind) {
        if let Some(mut entry) = self.reserved_counts.get_mut(&kind) {
            *entry = entry.saturating_sub(1);
        }
    }

    /// Memory-only enqueue used by rehydration (rows are already in the DB).
    pub(crate) async fn push_memory(&self, task: Task) {
        let task_clone = task.clone();
        let mut tasks = self.tasks.write().await;
        tasks.push_back(task.clone());
        self.task_store.insert(task.id.clone(), task);
        drop(tasks);
        self.notify.notify_one();
        if let Err(e) = self.sender.send(QueueEvent::TaskAdded(task_clone)) {
            tracing::warn!("send task enqueued event failed: {:?}", e);
        }
    }
    pub async fn register_active_task(&self, task: &Task, worker_id: usize) {
        let active_task = ActiveTaskInfo {
            task_id: task.id.clone(),
            task_type: task.task_type.clone(),
            description: task.description(),
            worker_id,
            started_at: OffsetDateTime::now_utc(),
            duration_secs: 0.0,
            progress: None,
        };
        self.active_tasks.insert(task.id.clone(), active_task);
        tracing::debug!("register active task {} (worker {})", task.id, worker_id);
    }
    pub async fn unregister_active_task(&self, task_id: &str) -> bool {
        let removed = self.active_tasks.remove(task_id).is_some();
        if removed {
            tracing::debug!("unregister active task {}", task_id);
        }
        removed
    }
    pub async fn update_task_progress(&self, task_id: &str, progress: f64) -> bool {
        if let Some(mut active_task) = self.active_tasks.get_mut(task_id) {
            active_task.progress = Some(progress);
            let diff = (OffsetDateTime::now_utc() - active_task.started_at).whole_milliseconds();
            active_task.duration_secs = diff as f64 / 1000.0;
            drop(active_task); // release the lock before sending event
            if let Err(e) = self
                .sender
                .send(QueueEvent::TaskProgress(task_id.to_string(), progress))
            {
                tracing::warn!("send task progress event failed: {:?}", e);
            }
            true
        } else {
            false
        }
    }
    pub async fn get_active_tasks(&self) -> Vec<ActiveTaskInfo> {
        let now = OffsetDateTime::now_utc();
        self.active_tasks
            .iter()
            .map(|r| {
                let mut task = r.value().clone();
                let diff = (now - task.started_at).whole_milliseconds();
                task.duration_secs = diff as f64 / 1000.0;
                task
            })
            .collect()
    }
    pub async fn active_task_count(&self) -> usize {
        self.active_tasks.len()
    }
    /// Cancel a still-queued (Pending) task: remove it from the pending
    /// queue and mark it Cancelled. Active tasks cannot be cancelled.
    /// Returns the updated task, or an error message.
    pub async fn cancel_task(&self, task_id: &str) -> Result<Task, String> {
        let Some(mut task) = self.get_task(task_id).await else {
            return Err(format!("task {task_id} not found"));
        };
        match task.status {
            TaskStatus::Pending => {}
            TaskStatus::Processing => {
                return Err(format!(
                    "task {task_id} is currently running and cannot be cancelled"
                ));
            }
            status => {
                return Err(format!(
                    "task {task_id} already finished ({:?}), nothing to cancel",
                    status
                ));
            }
        }
        {
            let mut tasks = self.tasks.write().await;
            let was_queued = tasks.iter().any(|t| t.id == task_id);
            if was_queued {
                tasks.retain(|t| t.id != task_id);
            } else if self.active_tasks.contains_key(task_id) {
                // Raced with a worker that just dequeued it
                return Err(format!(
                    "task {task_id} is currently running and cannot be cancelled"
                ));
            }
            // else: pending row from an older boot that never entered the
            // live queue — cancelling it directly is fine.
        }
        task.mark_cancelled();
        self.update_task(task.clone()).await;
        Ok(task)
    }
    /// Re-queue a Failed or Cancelled task for another run. The retry is
    /// persisted and counted. Returns the updated (Pending) task.
    pub async fn retry_task(&self, task_id: &str) -> Result<Task, String> {
        let Some(mut task) = self.get_task(task_id).await else {
            return Err(format!("task {task_id} not found"));
        };
        match task.status {
            TaskStatus::Failed | TaskStatus::Cancelled | TaskStatus::Dead => {}
            status => {
                return Err(format!(
                    "task {task_id} is {:?}; only failed or cancelled tasks can be retried",
                    status
                ));
            }
        }
        task.mark_requeued();
        // row already exists; persist the reset state before re-queueing
        if let Some(pool) = &self.db_pool
            && let Err(e) = telegrab_fx::db::task::update_state(pool, &task).await
        {
            tracing::warn!("persist task retry {} failed: {}", task.id, e);
        }
        self.push_memory(task.clone()).await;
        Ok(task)
    }
    pub async fn find_album_in_queue(&self, album_id: i32) -> Option<Task> {
        let tasks = self.tasks.read().await;
        tasks
            .iter()
            .find(|t| match t.task_type {
                TaskType::HtmlParse { id } => id == album_id,
                TaskType::DocDownload { id } => id == album_id,
                TaskType::CbzArchive { id } => id == album_id,
                _ => false,
            })
            .cloned()
    }
    pub async fn find_pic_in_queue(&self, pic_id: i32) -> Option<Task> {
        let tasks = self.tasks.read().await;
        tasks
            .iter()
            .find(|t| match t.task_type {
                TaskType::PicDownload { id } => id == pic_id,
                _ => false,
            })
            .cloned()
    }
    pub async fn is_album_active(&self, album_id: i32) -> bool {
        self.active_tasks.iter().any(|r| match r.value().task_type {
            TaskType::HtmlParse { id } => id == album_id,
            TaskType::DocDownload { id } => id == album_id,
            TaskType::CbzArchive { id } => id == album_id,
            _ => false,
        })
    }
    pub async fn is_pic_active(&self, pic_id: i32) -> bool {
        self.active_tasks.iter().any(|r| match r.value().task_type {
            TaskType::PicDownload { id } => id == pic_id,
            _ => false,
        })
    }
    pub async fn size(&self) -> usize {
        let tasks = self.tasks.read().await;
        tasks.len()
    }
    pub async fn get_tasks(&self) -> Vec<Task> {
        self.task_store.iter().map(|r| r.value().clone()).collect()
    }
    pub async fn get_task(&self, task_id: &str) -> Option<Task> {
        if let Some(t) = self.task_store.get(task_id) {
            return Some(t.value().clone());
        }
        // Memory miss: fall back to persistence (e.g. rows written before
        // this boot, never rehydrated into the store).
        if let Some(pool) = &self.db_pool {
            match telegrab_fx::db::task::find_by_id(pool, task_id).await {
                Ok(opt) => return opt,
                Err(e) => tracing::warn!("load persisted task {task_id} failed: {e}"),
            }
        }
        None
    }
    /// Insert a finished task into the store without touching the pending
    /// queue (used by restart history seeding).
    pub async fn seed_history(&self, task: Task) {
        self.task_store.insert(task.id.clone(), task);
    }
    pub async fn is_scan_active(&self) -> bool {
        self.active_tasks
            .iter()
            .any(|r| matches!(r.value().task_type, TaskType::ScanDir))
    }
    pub async fn is_parse_all_active(&self) -> bool {
        self.active_tasks
            .iter()
            .any(|r| matches!(r.value().task_type, TaskType::HtmlParseAll))
    }
    pub async fn update_task(&self, updated_task: Task) -> bool {
        let previous = self.task_store.get(&updated_task.id).map(|r| r.status);
        if let Some(from) = previous
            && !allowed_transition(from, updated_task.status)
        {
            tracing::warn!(
                task_id = %updated_task.id,
                from = ?from,
                to = ?updated_task.status,
                "rejected invalid task state transition"
            );
            return false;
        }
        if let Some(pool) = &self.db_pool {
            let persisted = match previous {
                Some(expected) => {
                    match telegrab_fx::db::task::update_state_cas(pool, &updated_task, expected)
                        .await
                    {
                        Ok(true) => true,
                        Ok(false) => {
                            tracing::warn!(
                                "persist task state {} rejected by CAS (stale state)",
                                updated_task.id
                            );
                            false
                        }
                        Err(e) => {
                            tracing::warn!("persist task state {} failed: {}", updated_task.id, e);
                            true
                        }
                    }
                }
                None => match telegrab_fx::db::task::update_state(pool, &updated_task).await {
                    Ok(()) => true,
                    Err(e) => {
                        tracing::warn!("persist task state {} failed: {}", updated_task.id, e);
                        true
                    }
                },
            };
            if !persisted {
                return false;
            }
        }
        self.task_store
            .insert(updated_task.id.clone(), updated_task.clone());
        if let Err(e) = self.sender.send(QueueEvent::TaskUpdated(updated_task)) {
            tracing::warn!("send task updated event failed: {:?}", e);
        }
        true
    }

    async fn find_duplicate(&self, task: &Task) -> Option<Task> {
        let key = dedup_key(&task.task_type);
        {
            let tasks = self.tasks.read().await;
            if let Some(existing) = tasks.iter().find(|t| {
                matches!(t.status, TaskStatus::Pending | TaskStatus::Processing)
                    && dedup_key(&t.task_type) == key
            }) {
                return Some(existing.clone());
            }
        }
        self.task_store.iter().find_map(|r| {
            let t = r.value();
            (matches!(t.status, TaskStatus::Pending | TaskStatus::Processing)
                && dedup_key(&t.task_type) == key)
                .then(|| t.clone())
        })
    }
    /// Enqueue a task; returns an existing Pending/Processing task with the
    /// same dedup key instead of creating a duplicate. Persists the row first
    /// so a crash right after the insert still re-runs on next startup.
    pub async fn enqueue(&self, task: Task) -> Task {
        let _guard = self.enqueue_lock.lock().await;
        if let Some(existing) = self.find_duplicate(&task).await {
            tracing::debug!(
                existing_id = %existing.id,
                duplicate_id = %task.id,
                "deduplicated enqueue request"
            );
            return existing;
        }
        if let Some(pool) = &self.db_pool
            && let Err(e) = telegrab_fx::db::task::insert(pool, &task).await
        {
            tracing::warn!("persist new task {} failed: {}", task.id, e);
        }
        self.push_memory(task.clone()).await;
        task
    }
    pub async fn dequeue(&self) -> Option<Task> {
        let mut tasks = self.tasks.write().await;
        for kind in TaskKind::PRIORITY {
            let limit = self
                .concurrency_limits
                .get(&kind)
                .copied()
                .unwrap_or(usize::MAX);
            let reserved = self.reserved_counts.get(&kind).map(|v| *v).unwrap_or(0);
            if reserved >= limit {
                continue;
            }
            if let Some(idx) = tasks
                .iter()
                .position(|t| TaskKind::from_type(&t.task_type) == kind)
            {
                let task = tasks.remove(idx)?;
                *self.reserved_counts.entry(kind).or_insert(0) += 1;
                return Some(task);
            }
        }
        None
    }
    pub async fn wait_for_task(&self, timeout: Option<Duration>) -> bool {
        {
            let tasks = self.tasks.read().await;
            if !tasks.is_empty() {
                return true;
            }
        }
        match timeout {
            Some(t) => {
                tokio::select! {
                    _ = tokio::time::sleep(t) => false,
                    _ = self.notify.notified() => true,
                }
            }
            None => {
                self.notify.notified().await;
                true
            }
        }
    }
    pub async fn clear(&self) -> Vec<Task> {
        let mut tasks = self.tasks.write().await;
        let cleared: Vec<Task> = tasks.drain(..).collect();
        if !cleared.is_empty()
            && let Err(e) = self.sender.send(QueueEvent::QueueCleared)
        {
            tracing::warn!("send tasks cleared event failed: {:?}", e);
        }
        cleared
    }
    pub async fn cleanup_completed_tasks(&self, keep_recent: usize) -> usize {
        let mut completed_tasks: Vec<String> = Vec::new();
        let mut failed_tasks: Vec<String> = Vec::new();
        for r in self.task_store.iter() {
            match r.value().status {
                TaskStatus::Completed => completed_tasks.push(r.key().clone()),
                TaskStatus::Failed | TaskStatus::Cancelled | TaskStatus::Dead => {
                    failed_tasks.push(r.key().clone())
                }
                _ => {}
            }
        }
        let mut removed_ids: Vec<String> = Vec::new();
        // Prune oldest completed tasks beyond keep_recent
        if completed_tasks.len() > keep_recent {
            completed_tasks.sort_by(|a, b| {
                let a = self.task_store.get(a).map(|r| r.created_at);
                let b = self.task_store.get(b).map(|r| r.created_at);
                match (a, b) {
                    (Some(a), Some(b)) => a.cmp(&b),
                    _ => std::cmp::Ordering::Equal,
                }
            });
            let to_remove = completed_tasks.len() - keep_recent;
            for id in completed_tasks.iter().take(to_remove) {
                self.task_store.remove(id);
                removed_ids.push(id.clone());
            }
        }
        // If still over max_total_tasks, prune oldest failed tasks
        let excess = self.task_store.len().saturating_sub(self.max_total_tasks);
        if excess > 0 && !failed_tasks.is_empty() {
            failed_tasks.sort_by(|a, b| {
                let a = self.task_store.get(a).map(|r| r.created_at);
                let b = self.task_store.get(b).map(|r| r.created_at);
                match (a, b) {
                    (Some(a), Some(b)) => a.cmp(&b),
                    _ => std::cmp::Ordering::Equal,
                }
            });
            for id in failed_tasks.iter().take(excess) {
                if self.task_store.remove(id).is_some() {
                    removed_ids.push(id.clone());
                }
            }
        }
        if !removed_ids.is_empty()
            && let Some(pool) = &self.db_pool
            && let Err(e) = telegrab_fx::db::task::delete_by_ids(pool, &removed_ids).await
        {
            tracing::warn!("persist task cleanup failed: {}", e);
        }
        removed_ids.len()
    }
}
