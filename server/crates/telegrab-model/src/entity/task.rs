use async_graphql::Enum;
use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TaskType {
    HtmlParse { id: i32 },
    DocDownload { id: i32 },
    PicDownload { id: i32 },
    CbzArchive { id: i32 },
    ScanDir,
    RemoveCbz { id: i32 },
    FSCbzAdded { path: String },
    FSCbzRemoved { path: String },
    HtmlParseAll,
}

#[derive(Debug, Clone, Copy, Eq, PartialEq, Enum, Serialize, Deserialize)]
pub enum TaskStatus {
    Pending,
    Processing,
    Completed,
    Failed,
    Cancelled,
    Dead,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    pub id: String,
    pub task_type: TaskType,
    pub status: TaskStatus,
    pub created_at: OffsetDateTime,
    pub started_at: Option<OffsetDateTime>,
    pub completed_at: Option<OffsetDateTime>,
    pub result: Option<String>,
    pub error: Option<String>,
    /// How many times this task has been re-queued after a failure/cancel
    pub retry_count: u32,
    /// Manual retries are unlimited; kept for the upcoming auto-retry policy
    pub max_retries: u32,
    /// When set, a Pending task is scheduled for delayed retry at this time.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub next_run_at: Option<OffsetDateTime>,
}

impl Task {
    fn fresh(task_type: TaskType) -> Self {
        Self {
            id: Uuid::new_v4().to_string(),
            task_type,
            status: TaskStatus::Pending,
            created_at: OffsetDateTime::now_utc(),
            started_at: None,
            completed_at: None,
            result: None,
            error: None,
            retry_count: 0,
            max_retries: 3,
            next_run_at: None,
        }
    }
    pub fn new_html_parse_task(album_id: i32) -> Self {
        Self::fresh(TaskType::HtmlParse { id: album_id })
    }
    pub fn new_doc_download_task(album_id: i32) -> Self {
        Self::fresh(TaskType::DocDownload { id: album_id })
    }
    pub fn new_pic_download_task(pic_id: i32) -> Self {
        Self::fresh(TaskType::PicDownload { id: pic_id })
    }
    pub fn new_cbz_archive_task(album_id: i32) -> Self {
        Self::fresh(TaskType::CbzArchive { id: album_id })
    }
    pub fn new_scan_dir_task() -> Self {
        Self::fresh(TaskType::ScanDir)
    }
    pub fn new_remove_cbz_task(cbz_id: i32) -> Self {
        Self::fresh(TaskType::RemoveCbz { id: cbz_id })
    }
    pub fn new_fs_cbz_added_task(path: String) -> Self {
        Self::fresh(TaskType::FSCbzAdded { path })
    }
    pub fn new_fs_cbz_removed_task(path: String) -> Self {
        Self::fresh(TaskType::FSCbzRemoved { path })
    }
    pub fn new_html_parse_all_task() -> Self {
        Self::fresh(TaskType::HtmlParseAll)
    }
    pub fn mark_processing(&mut self) {
        self.status = TaskStatus::Processing;
        self.started_at = Some(OffsetDateTime::now_utc());
        self.next_run_at = None;
    }
    pub fn mark_completed(&mut self, result: Option<String>) {
        self.status = TaskStatus::Completed;
        self.completed_at = Some(OffsetDateTime::now_utc());
        self.result = result;
        self.next_run_at = None;
    }
    pub fn mark_failed(&mut self, error: String) {
        self.status = TaskStatus::Failed;
        self.completed_at = Some(OffsetDateTime::now_utc());
        self.error = Some(error);
        self.next_run_at = None;
    }
    pub fn mark_dead(&mut self, error: String) {
        self.status = TaskStatus::Dead;
        self.completed_at = Some(OffsetDateTime::now_utc());
        self.error = Some(error);
        self.next_run_at = None;
    }
    pub fn mark_cancelled(&mut self) {
        self.status = TaskStatus::Cancelled;
        self.completed_at = Some(OffsetDateTime::now_utc());
        self.next_run_at = None;
    }
    /// Reset to Pending, counting one more retry. Only meaningful for
    /// Failed / Cancelled tasks.
    pub fn mark_requeued(&mut self) {
        self.status = TaskStatus::Pending;
        self.started_at = None;
        self.completed_at = None;
        self.result = None;
        self.error = None;
        self.next_run_at = None;
        self.retry_count += 1;
    }
    pub fn description(&self) -> String {
        match &self.task_type {
            TaskType::HtmlParse { id: album_id } => format!("Parse album: {}", album_id),
            TaskType::DocDownload { id: album_id } => {
                format!("Download pic: {}", album_id)
            }
            TaskType::PicDownload { id: pic_id } => {
                format!("Download pic: {}", pic_id)
            }
            TaskType::CbzArchive { id: album_id } => {
                format!("Archive album: {}", album_id)
            }
            TaskType::ScanDir => "Scan dir".to_string(),
            TaskType::RemoveCbz { id: cbz_id } => {
                format!("Remove cbz: {}", cbz_id)
            }
            TaskType::FSCbzAdded { path } => format!("FSCbzAdded: {}", path),
            TaskType::FSCbzRemoved { path } => format!("FSCbzRemoved: {}", path),
            TaskType::HtmlParseAll => "HtmlParseAll".to_string(),
        }
    }
}

impl From<TaskType> for String {
    fn from(val: TaskType) -> Self {
        match val {
            TaskType::HtmlParse { id } => format!("HtmlParse: {}", id),
            TaskType::DocDownload { id } => format!("DocDownload: {}", id),
            TaskType::PicDownload { id } => format!("PicDownload: {}", id),
            TaskType::CbzArchive { id } => format!("CbzArchive: {}", id),
            TaskType::ScanDir => "ScanDir".to_string(),
            TaskType::RemoveCbz { id } => format!("RemoveCbz: {}", id),
            TaskType::FSCbzAdded { path } => format!("FSCbzAdded: {}", path),
            TaskType::FSCbzRemoved { path } => format!("FSCbzRemoved: {}", path),
            TaskType::HtmlParseAll => "HtmlParseAll".to_string(),
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnqueueRequest {
    pub id: i32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EnqueueResponse {
    pub task_id: String,
    pub task_type: String,
    pub message: String,
    pub queue_size: usize,
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QueueInfo {
    pub queue_size: usize,
    pub all_tasks: Vec<Task>,
    pub stats: QueueStats,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QueueStats {
    pub pending: usize,
    pub processing: usize,
    pub completed: usize,
    pub failed: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveTaskInfo {
    pub task_id: String,
    pub task_type: TaskType,
    pub description: String,
    pub worker_id: usize,
    pub started_at: OffsetDateTime,
    pub duration_secs: f64,
    pub progress: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveTaskResponse {
    pub count: usize,
    pub tasks: Vec<ActiveTaskInfo>,
    pub workers: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum QueueEvent {
    TaskAdded(Task),
    TaskRemoved(String),
    TaskUpdated(Task),
    TaskProgress(String, f64),
    QueueCleared,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupRequest {
    #[serde(default = "default_keep_count")]
    pub keep_recent: usize,
}

fn default_keep_count() -> usize {
    100
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupResponse {
    pub message: String,
    pub removed_count: usize,
    pub remaining_completed: usize,
    pub total_tasks: usize,
}
