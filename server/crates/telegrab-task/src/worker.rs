use crate::Result;
use crate::TaskContext;
use crate::graceful::{GracefulShutdown, TaskGuard};
use crate::queue::{QueueState, TaskKind};
use crate::watcher::scan_dir_recursive;
use sqlx_postgres::PgPool;
use std::collections::HashSet;
use std::io::{BufReader, Write};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use telegrab_fx::cache::CacheClient;
use telegrab_fx::fetch::HttpClientManager;
use telegrab_fx::util;
use telegrab_model::entity::album::{Album, ComicInfo};
use telegrab_model::entity::pic::Pic;
use telegrab_model::entity::task::{QueueEvent, Task, TaskStatus, TaskType};
use zip::write::SimpleFileOptions;

fn task_timeout(task_type: &TaskType) -> Duration {
    match task_type {
        TaskType::CbzArchive { .. } => Duration::from_secs(600),
        TaskType::DocDownload { .. } => Duration::from_secs(300),
        TaskType::HtmlParseAll => Duration::from_secs(600),
        TaskType::ScanDir => Duration::from_secs(300),
        _ => Duration::from_secs(120),
    }
}

/// RAII guard that removes the active-task entry on drop,
/// ensuring cleanup even if the worker panics mid-task.
struct ActiveTaskGuard {
    queue_state: Arc<QueueState>,
    task_id: String,
    kind: TaskKind,
}

impl Drop for ActiveTaskGuard {
    fn drop(&mut self) {
        self.queue_state.active_tasks.remove(&self.task_id);
        self.queue_state.release_task_kind(self.kind);
        tracing::debug!("active task {} cleaned up by guard", self.task_id);
    }
}

#[derive(Debug, Clone)]
pub struct TaskWorker {
    queue_state: Arc<QueueState>,
    shutdown: Arc<GracefulShutdown>,
    http_client: HttpClientManager,
    db_pool: PgPool,
    cache: CacheClient,
    worker_id: usize,
    pic_dir: Arc<String>,
    cbz_dir: Arc<String>,
}

impl TaskWorker {
    pub fn new(ctx: &TaskContext, worker_id: usize) -> Self {
        Self {
            queue_state: ctx.queue_state.clone(),
            shutdown: ctx.shutdown.clone(),
            http_client: ctx.http_client.clone(),
            db_pool: ctx.db_pool.clone(),
            cache: ctx.cache.clone(),
            pic_dir: ctx.pic_dir.clone(),
            cbz_dir: ctx.cbz_dir.clone(),
            worker_id,
        }
    }
    pub async fn start(&self) {
        tracing::info!("Worker {} started", self.worker_id);
        let mut shutdown_rx = self.shutdown.get_shutdown_rx();
        loop {
            tokio::select! {
                _ = shutdown_rx.recv() => {
                    tracing::info!("Worker {} received shutdown signal, stop to receive new tasks", self.worker_id);
                    break;
                }
                _ = async {
                    loop{
                        if self.shutdown.is_shutting_down(){
                            tracing::info!("Worker {} is shutting down, no more waiting  for tasks", self.worker_id);
                            return;
                        }
                        let has_task = self.queue_state.wait_for_task(Some(Duration::from_secs(5))).await;
                        if has_task {
                            break;
                        } else {
                            continue;
                        }

                    }
                    match self.process_queue_with_guard().await{
                        Ok(Some(true)) => {
                            tracing::info!("Worker {} processed a task", self.worker_id);
                        }
                        Ok(Some(false)) => {
                            // Queue empty or all task types at concurrency limit.
                            tokio::time::sleep(Duration::from_millis(100)).await;
                        }
                        Ok(None) => {
                            tracing::info!("Worker {} is shutting down, no more new tasks", self.worker_id);
                        }
                        Err(e) => {
                            tracing::error!("Worker {} encountered an error on queue: {}", self.worker_id, e);
                            tokio::time::sleep(Duration::from_secs(1)).await;
                        }
                    }
                }=>{}
            }
        }
        tracing::info!(
            "Worker {} waiting for current tasks to finish",
            self.worker_id
        );
        self.wait_for_current_tasks().await;
        tracing::info!("Worker {} stopped", self.worker_id);
    }
    async fn process_queue_with_guard(&self) -> Result<Option<bool>, String> {
        let _guard = match TaskGuard::new(self.shutdown.clone()) {
            Some(guard) => guard,
            None => return Ok(None),
        };

        let task = self.queue_state.dequeue().await;
        match task {
            Some(mut task) => {
                tracing::info!("Worker {} processing task: {:?}", self.worker_id, task);
                task.mark_processing();
                // Register active task + guard before the CAS so any early
                // return (or panic) always cleans up active_tasks.
                self.queue_state
                    .register_active_task(&task, self.worker_id)
                    .await;
                let _active_guard = ActiveTaskGuard {
                    queue_state: self.queue_state.clone(),
                    task_id: task.id.clone(),
                    kind: TaskKind::from_type(&task.task_type),
                };
                if !self.queue_state.update_task(task.clone()).await {
                    tracing::warn!(
                        "Worker {} can not update task {}, it may be processed by other worker",
                        self.worker_id,
                        task.id
                    );
                    return Ok(Some(false));
                }
                let timeout_dur = task_timeout(&task.task_type);
                let result = match tokio::time::timeout(timeout_dur, async {
                    match &task.task_type {
                        TaskType::HtmlParse { id: album_id } => {
                            self.process_html_parse_task(album_id).await
                        }
                        TaskType::DocDownload { id: album_id } => {
                            self.process_doc_download_task(album_id, &task.id).await
                        }
                        TaskType::PicDownload { id: pic_id } => {
                            self.process_pic_download_task(pic_id).await
                        }
                        TaskType::CbzArchive { id: album_id } => {
                            self.process_cbz_archive_task(album_id, &task.id).await
                        }
                        TaskType::ScanDir => self.process_scan_dir_task().await,
                        TaskType::RemoveCbz { id: cbz_id } => {
                            self.process_remove_cbz_task(cbz_id).await
                        }
                        TaskType::FSCbzAdded { path } => self.process_fs_cbz_added_task(path).await,
                        TaskType::FSCbzRemoved { path } => {
                            self.process_fs_cbz_removed_task(path).await
                        }
                        TaskType::HtmlParseAll => self.process_html_parse_all_task(&task.id).await,
                    }
                })
                .await
                {
                    Ok(result) => result,
                    Err(_) => Err(crate::Error::Message(format!(
                        "task timed out after {}s",
                        timeout_dur.as_secs()
                    ))),
                };
                self.queue_state.unregister_active_task(&task.id).await;
                let mut retry_delay: Option<u64> = None;
                match result {
                    Ok(task_result) => {
                        task.mark_completed(task_result);
                        tracing::info!(
                            "Worker {} processed task {} successfully",
                            self.worker_id,
                            task.id
                        );
                    }
                    Err(err) => {
                        let message = err.to_string();
                        let can_retry = telegrab_flows::task_flow::can_auto_retry(
                            task.retry_count,
                            task.max_retries,
                        );
                        if can_retry && telegrab_flows::task_flow::is_transient_error(&message) {
                            task.mark_requeued();
                            task.error = Some(message.clone());
                            let delay_secs =
                                telegrab_flows::task_flow::retry_backoff_secs(task.retry_count);
                            task.next_run_at = Some(
                                time::OffsetDateTime::now_utc()
                                    + time::Duration::seconds(delay_secs as i64),
                            );
                            retry_delay = Some(delay_secs);
                            tracing::warn!(
                                "Worker {} task {} failed transiently: {}; retry {}/{} in {}s",
                                self.worker_id,
                                task.id,
                                message,
                                task.retry_count,
                                task.max_retries,
                                delay_secs
                            );
                        } else if can_retry {
                            task.mark_failed(message.clone());
                            tracing::warn!(
                                "Worker {} task {} failed permanently: {}",
                                self.worker_id,
                                task.id,
                                message
                            );
                        } else {
                            task.mark_dead(message.clone());
                            tracing::error!(
                                "Worker {} task {} exhausted retries ({}): {}",
                                self.worker_id,
                                task.id,
                                task.max_retries,
                                message
                            );
                        }
                    }
                }
                if !self.queue_state.update_task(task.clone()).await {
                    tracing::warn!(
                        "Worker {} can not update task {} to final state",
                        self.worker_id,
                        task.id
                    );
                }
                if let Some(delay_secs) = retry_delay {
                    let queue_state = self.queue_state.clone();
                    let mut delayed_task = task.clone();
                    tokio::spawn(async move {
                        tokio::time::sleep(Duration::from_secs(delay_secs)).await;
                        if let Some(current) = queue_state.get_task(&delayed_task.id).await
                            && current.status == TaskStatus::Pending
                        {
                            delayed_task.next_run_at = None;
                            queue_state.push_memory(delayed_task).await;
                        }
                    });
                } else if let Err(err) = self
                    .queue_state
                    .sender
                    .send(QueueEvent::TaskRemoved(task.id.clone()))
                {
                    tracing::warn!(
                        "Worker {} send TaskRemoved event {} failed: {}",
                        self.worker_id,
                        task.id,
                        err
                    );
                }
                Ok(Some(true))
            }
            None => Ok(Some(false)),
        }
    }
    async fn inner_process_html_parse(&self, album: &Album) -> Result<Option<String>> {
        let telegraph_post = self.http_client.parse_telegraph_post(&album.url).await?;
        let plan = telegrab_flows::parse_flow::plan_parsed_album(telegraph_post);
        let urls: Vec<&str> = plan.image_urls.iter().map(String::as_str).collect();
        let seqs: Vec<i32> = (0..plan.image_urls.len() as i32).collect();
        let album = telegrab_fx::db::album::save_parsed_album(
            &self.db_pool,
            album.id,
            plan.title,
            plan.page_date,
            plan.page_count,
            plan.web,
            &urls,
            &seqs,
        )
        .await?;
        self.cache.bump_versions(&["albums", "opds", "stats"]).await;
        let cover_pic =
            telegrab_flows::download_flow::get_cover_pic_by_album_id(&self.db_pool, album.id)
                .await?;
        let cover_task = Task::new_pic_download_task(cover_pic.id);
        self.queue_state.enqueue(cover_task).await;
        Ok(album.page_title)
    }
    async fn process_html_parse_task(&self, id: &i32) -> Result<Option<String>> {
        let album = telegrab_flows::album_flow::get_album_by_id(&self.db_pool, *id).await?;
        if album.status == 1 && album.page_title.is_some() {
            return Ok(album.page_title);
        }
        self.inner_process_html_parse(&album).await
    }
    async fn process_html_parse_all_task(&self, task_id: &str) -> Result<Option<String>> {
        let docs = telegrab_flows::album_flow::get_unparsed_albums(&self.db_pool).await?;
        let total = docs.len();
        let mut succeeded = 0;
        let mut progress = 0f64;
        for album in docs {
            if album.status == 0
                && let Err(_) = self.inner_process_html_parse(&album).await
            {
                tracing::warn!(
                    "Worker {} process html parse task for album {} failed",
                    self.worker_id,
                    album.id
                );
            }
            succeeded += 1;
            let new_progress = succeeded as f64 / total as f64;
            if new_progress - progress > 1.0 {
                self.queue_state
                    .update_task_progress(task_id, new_progress)
                    .await;
                progress = new_progress;
            }
        }
        progress = 1.0;
        self.queue_state
            .update_task_progress(task_id, progress)
            .await;
        Ok(None)
    }
    async fn process_pic_download_task(&self, id: &i32) -> Result<Option<String>> {
        let pic = telegrab_flows::download_flow::get_pic_by_id(&self.db_pool, *id).await?;
        let album =
            telegrab_flows::album_flow::get_album_by_id(&self.db_pool, pic.album_id).await?;
        let total: usize = album.page_count.map(|n| n as usize).unwrap_or(1);
        let last_path_segment = util::url_last_segment(&album.url).unwrap_or_else(|| {
            tracing::warn!("Failed to extract URL segment from: {}", album.url);
            album.url.clone()
        });
        let save_dir = PathBuf::from(self.pic_dir.as_ref()).join(last_path_segment);
        util::ensure_dir_exists(&save_dir).await?;
        if album.status < 2
            && self
                .inner_process_pic_download(&pic, total, &save_dir)
                .await
                .is_ok()
            && !telegrab_flows::download_flow::has_undownloaded_pics_by_album_id(
                &self.db_pool,
                album.id,
            )
            .await?
        {
            let _ = telegrab_fx::db::album::update_album_status(&self.db_pool, album.id, 2).await;
        }
        self.cache.bump_versions(&["albums", "opds", "stats"]).await;
        Ok(None)
    }
    async fn inner_process_pic_download(
        &self,
        pic: &Pic,
        total: usize,
        save_dir: &Path,
    ) -> Result<Option<String>> {
        if pic.status != 0 {
            return Ok(None);
        }
        let pic_url = pic.url.clone();
        let seq = pic.seq;
        let ext = pic_url.split('.').next_back().unwrap_or("jpg");
        let filename = util::format_page_filename(seq as usize, total, ext);
        let filepath = save_dir.join(filename);
        if Path::new(&filepath).exists() {
            tracing::info!(
                "Worker {} pic {} already exists, skip download",
                self.worker_id,
                pic.id
            );
            telegrab_fx::db::pic::update_pic_status(&self.db_pool, pic.id, 1).await?;
            return Ok(Some(format!("Pic {} already exists", pic.id)));
        }
        if let Err(err) = self.http_client.download_file(&pic_url, &filepath).await {
            tracing::warn!(
                "Worker {} download pic {} failed: {}",
                self.worker_id,
                pic_url,
                err
            );
            Ok(None)
        } else {
            // Record the content hash so later integrity checks can detect
            // corruption without re-downloading.
            if let Err(e) = util::write_content_hash(&filepath).await {
                tracing::warn!(
                    "Worker {} failed to write hash sidecar for {}: {}",
                    self.worker_id,
                    filepath.display(),
                    e
                );
            }
            telegrab_fx::db::pic::update_pic_status(&self.db_pool, pic.id, 1).await?;
            Ok(Some(format!("Download Pic {} Successful", pic.id)))
        }
    }
    async fn process_doc_download_task(&self, id: &i32, task_id: &str) -> Result<Option<String>> {
        let album = telegrab_flows::album_flow::get_album_by_id(&self.db_pool, *id).await?;
        let last_path_segment = util::url_last_segment(&album.url).unwrap_or_else(|| {
            tracing::warn!("Failed to extract URL segment from: {}", album.url);
            album.url.clone()
        });
        let save_dir = PathBuf::from(self.pic_dir.as_ref()).join(last_path_segment);
        util::ensure_dir_exists(&save_dir).await?;
        let pics = telegrab_flows::download_flow::get_pics_by_album_id(&self.db_pool, *id).await?;
        let total = pics.len();
        let mut succeeded = 0;
        let mut progress = 0f64;
        for pic in pics.iter() {
            if let Ok(Some(_)) = self.inner_process_pic_download(pic, total, &save_dir).await {
                succeeded += 1;
                let new_progress = succeeded as f64 / total as f64;
                if new_progress - progress > 1.0 {
                    progress = new_progress;
                    self.queue_state
                        .update_task_progress(task_id, progress)
                        .await;
                }
            }
        }
        if album.status < 2
            && !telegrab_flows::download_flow::has_undownloaded_pics_by_album_id(
                &self.db_pool,
                album.id,
            )
            .await?
        {
            progress = 1.0;
            let _ = telegrab_fx::db::album::update_album_status(&self.db_pool, album.id, 2).await;
        }
        self.queue_state
            .update_task_progress(task_id, progress)
            .await;
        self.cache.bump_versions(&["albums", "opds", "stats"]).await;
        Ok(Some(format!(
            "{},{}/{}",
            save_dir.display(),
            succeeded,
            total
        )))
    }
    async fn process_cbz_archive_task(&self, id: &i32, task_id: &str) -> Result<Option<String>> {
        let mut album = telegrab_flows::album_flow::get_album_by_id(&self.db_pool, *id).await?;
        let pics = telegrab_flows::download_flow::get_pics_by_album_id(&self.db_pool, *id).await?;
        album.page_count = Some(pics.len() as i16);
        let doc_xml: ComicInfo = ComicInfo::from(album.clone());
        let mut xml = String::new();
        quick_xml::se::to_writer(&mut xml, &doc_xml).map_err(|e| {
            crate::Error::Message(format!("Failed to serialize ComicInfo Xml: {}", e))
        })?;
        let xml_with_decl = format!(r#"<?xml version="1.0" encoding="utf-8"?>{}"#, xml);
        let last_path_segment = util::url_last_segment(&album.url).unwrap_or_else(|| {
            tracing::warn!("Failed to extract URL segment from: {}", album.url);
            album.url.clone()
        });
        util::ensure_dir_exists(self.cbz_dir.as_ref()).await?;
        let pic_dir = PathBuf::from(self.pic_dir.as_ref()).join(&last_path_segment);
        let cbz_filename = match (album.writer, album.title, album.page_title) {
            (Some(writer), Some(title), _) => format!("[{}]{}", writer, title),
            (_, None, Some(page_title)) => page_title.to_string(),
            _ => last_path_segment.to_string(),
        };
        let cbz_full_filename = format!("{}.cbz", cbz_filename);
        let zip_file_path = PathBuf::from(self.cbz_dir.as_ref()).join(cbz_full_filename.clone());

        let zip_file_path_clone = zip_file_path.clone();
        let tmp_zip_path = zip_file_path.with_extension(format!("tmp-{task_id}"));
        let tmp_zip_path_clone = tmp_zip_path.clone();
        let pic_dir_clone = pic_dir.clone();
        let xml_with_decl_clone = xml_with_decl.clone();
        let worker_id = self.worker_id;

        let result = tokio::task::spawn_blocking(move || -> Result<()> {
            let files = match util::get_files_in_dir(&pic_dir_clone) {
                Ok(f) => f,
                Err(err) => {
                    tracing::warn!(
                        "Worker {} get files in dir {} failed: {}",
                        worker_id,
                        pic_dir_clone.display(),
                        err
                    );
                    return Ok(());
                }
            };
            let zip_file = std::fs::File::create(&tmp_zip_path_clone)?;
            let mut zip_writer = zip::ZipWriter::new(zip_file);
            let simple_options = SimpleFileOptions::default();

            zip_writer
                .start_file("ComicInfo.xml", simple_options)
                .map_err(crate::Error::msg)?;
            zip_writer.write_all(xml_with_decl_clone.as_bytes())?;

            for file in &files {
                let Some(name) = file.file_name() else {
                    tracing::warn!(
                        "Worker {} skip file without file name: {:?}",
                        worker_id,
                        file
                    );
                    continue;
                };
                let filename = name.to_string_lossy().to_string();
                zip_writer
                    .start_file(&filename, simple_options)
                    .map_err(crate::Error::msg)?;
                let f = std::fs::File::open(file)?;
                let mut reader = BufReader::new(f);
                std::io::copy(&mut reader, &mut zip_writer)?;
            }

            let zip_file = zip_writer.finish().map_err(crate::Error::msg)?;
            drop(zip_file);
            if let Err(e) = std::fs::rename(&tmp_zip_path_clone, &zip_file_path_clone) {
                let _ = std::fs::remove_file(&tmp_zip_path_clone);
                return Err(crate::Error::msg(e));
            }
            Ok(())
        })
        .await
        .map_err(crate::Error::msg)?;

        result?;

        telegrab_fx::db::album::update_album_status(&self.db_pool, *id, 3).await?;
        let cbz_path = cbz_full_filename.clone();
        let cbz_option =
            telegrab_fx::db::cbz::find_cbz_by_path(&self.db_pool, cbz_path.clone()).await?;
        if let Some(cbz) = cbz_option {
            telegrab_fx::db::cbz::update_cbz_by_id(&self.db_pool, cbz.id, Some(*id)).await?;
        } else {
            telegrab_fx::db::cbz::insert_cbz_with_album_id(&self.db_pool, *id, cbz_path).await?;
        }
        self.cache.bump_versions(&["albums", "opds", "stats"]).await;
        Ok(None)
    }
    async fn process_scan_dir_task(&self) -> Result<Option<String>> {
        let dir = Path::new(self.cbz_dir.as_ref());
        let mut files = HashSet::new();
        scan_dir_recursive(dir, &mut files).await;
        for file in files {
            let Some(name) = file.file_name() else {
                tracing::warn!("skip cbz file without file name: {:?}", file);
                continue;
            };
            let filename = name.to_string_lossy().to_string();
            let cbz_in_db =
                telegrab_fx::db::cbz::find_cbz_by_path(&self.db_pool, filename.clone()).await?;
            if cbz_in_db.is_none() {
                telegrab_fx::db::cbz::insert_cbz(&self.db_pool, filename).await?;
            }
        }
        self.cache.bump_versions(&["albums", "opds", "stats"]).await;
        Ok(None)
    }
    async fn process_remove_cbz_task(&self, cbz_id: &i32) -> Result<Option<String>> {
        let cbz = telegrab_fx::db::cbz::find_cbz_by_id(&self.db_pool, *cbz_id).await?;
        let cbz_path = PathBuf::from(self.cbz_dir.as_ref()).join(cbz.path);
        if let Err(err) = std::fs::remove_file(cbz_path) {
            tracing::warn!("Remove cbz {} failed: {}", cbz_id, err);
        }
        telegrab_fx::db::cbz::delete_cbz_by_id(&self.db_pool, *cbz_id).await?;
        self.cache.bump_versions(&["albums", "opds", "stats"]).await;
        Ok(None)
    }
    async fn process_fs_cbz_added_task(&self, path: &str) -> Result<Option<String>> {
        let cbz_in_db =
            telegrab_fx::db::cbz::find_cbz_by_path(&self.db_pool, path.to_string()).await?;
        if cbz_in_db.is_none() {
            telegrab_fx::db::cbz::insert_cbz(&self.db_pool, path.to_string()).await?;
        }
        self.cache.bump_versions(&["albums", "opds", "stats"]).await;
        Ok(None)
    }
    async fn process_fs_cbz_removed_task(&self, path: &str) -> Result<Option<String>> {
        let cbz_in_db =
            telegrab_fx::db::cbz::find_cbz_by_path(&self.db_pool, path.to_string()).await?;
        if let Some(cbz) = cbz_in_db {
            telegrab_fx::db::cbz::delete_cbz_by_id(&self.db_pool, cbz.id).await?;
        }
        self.cache.bump_versions(&["albums", "opds", "stats"]).await;
        Ok(None)
    }
    async fn wait_for_current_tasks(&self) {
        let active_tasks = self.queue_state.active_task_count().await;
        if active_tasks > 0 {
            tracing::info!(
                "Worker {} waiting for {} active tasks to finish",
                self.worker_id,
                active_tasks
            );
            for i in 0..30 {
                tokio::time::sleep(Duration::from_secs(1)).await;
                let remaining = self.queue_state.active_task_count().await;
                if remaining == 0 {
                    tracing::info!("Worker {} all active tasks finished", self.worker_id);
                    return;
                }
                tracing::info!(
                    "Worker {} awaiting...({}/30s), remaining tasks: {}",
                    self.worker_id,
                    i,
                    remaining
                );
            }
            tracing::warn!(
                "Worker {} timed out waiting, force shutdown",
                self.worker_id
            );
        } else {
            tracing::info!("Worker {} no active task", self.worker_id);
        }
    }
}

/// Spawn the worker pool. One OS task per worker, each looping over the queue
/// until shutdown.
pub async fn start_background_workers(ctx: TaskContext, worker_count: usize) {
    tracing::info!("Start {worker_count} worker(s)");
    for worker_id in 0..worker_count {
        let worker = TaskWorker::new(&ctx, worker_id);
        tokio::spawn(async move {
            worker.start().await;
        });
    }
}
/// Spawn the periodic completed-task cleanup loop.
pub async fn start_auto_cleanup_task(
    ctx: TaskContext,
    cleanup_interval_secs: u64,
    max_completed_tasks: usize,
) {
    let cleanup_interval = cleanup_interval_secs;
    tokio::spawn(async move {
        let mut shutdown_rx = ctx.shutdown.get_shutdown_rx();
        tracing::info!(
            "Start Auto Cleanup Task, cleanup in every {}s, remain {} tasks at most",
            cleanup_interval,
            max_completed_tasks
        );
        loop {
            tokio::select! {
                _ = shutdown_rx.recv() => {
                    tracing::info!("Auto Cleanup Task received shutdown signal, stop.");
                    break;
                }
                _ = tokio::time::sleep(Duration::from_secs(cleanup_interval)) => {
                    let removed_count = ctx.queue_state.cleanup_completed_tasks(max_completed_tasks).await;
                    if removed_count > 0{
                        tracing::info!("{} tasks cleaned", removed_count);
                        let tasks = ctx.queue_state.get_tasks().await;
                        let remaining_completed = tasks.iter().filter(|t| matches!(t.status, TaskStatus::Completed)).count();
                        tracing::info!("{} tasks remaining, {} tasks total.",  remaining_completed,tasks.len());
                    }
                }
            }
        }
    });
}
