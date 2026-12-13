use crate::Result;
use crate::configuration::Settings;
use crate::graceful::{GracefulShutdown, TaskGuard};
use crate::http_client::HttpClientManager;
use crate::model::entity::doc::{ComicInfo, Doc};
use crate::model::entity::pic::Pic;
use crate::model::entity::task::{QueueEvent, Task, TaskStatus, TaskType};
use crate::service;
use crate::state::{AppState, QueueState};
use notify::event::{CreateKind, RemoveKind};
use notify::{Event, EventKind, RecursiveMode, Watcher};
use sqlx_postgres::PgPool;
use std::collections::HashSet;
use std::io::{BufReader, Write};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use telegrab_core::util;
use tokio::sync::mpsc;
use zip::write::SimpleFileOptions;

/// RAII guard that removes the active-task entry on drop,
/// ensuring cleanup even if the worker panics mid-task.
struct ActiveTaskGuard {
    queue_state: Arc<QueueState>,
    task_id: String,
}

impl Drop for ActiveTaskGuard {
    fn drop(&mut self) {
        self.queue_state.active_tasks.remove(&self.task_id);
        tracing::debug!("active task {} cleaned up by guard", self.task_id);
    }
}

#[derive(Debug, Clone)]
pub struct TaskWorker {
    queue_state: Arc<QueueState>,
    shutdown: Arc<GracefulShutdown>,
    http_client: HttpClientManager,
    db_pool: PgPool,
    worker_id: usize,
    pic_dir: Arc<String>,
    cbz_dir: Arc<String>,
}

impl TaskWorker {
    pub fn new(app_state: &AppState, worker_id: usize) -> Self {
        Self {
            queue_state: app_state.queue_state.clone(),
            shutdown: app_state.shutdown.clone(),
            http_client: app_state.http_client.clone(),
            db_pool: app_state.db_pool.clone(),
            pic_dir: app_state.pic_dir.clone(),
            cbz_dir: app_state.cbz_dir.clone(),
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
                            // empty queue, wait for next task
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

                if !self.queue_state.update_task(task.clone()).await {
                    tracing::warn!(
                        "Worker {} can not update task {}, it may be processed by other worker",
                        self.worker_id,
                        task.id
                    );
                    return Ok(Some(false));
                }
                self.queue_state
                    .register_active_task(&task, self.worker_id)
                    .await;
                // Cleanup active_tasks on panic; no-op double-remove if we unregister normally.
                let _active_guard = ActiveTaskGuard {
                    queue_state: self.queue_state.clone(),
                    task_id: task.id.clone(),
                };
                let result = match &task.task_type {
                    TaskType::HtmlParse { id: doc_id } => {
                        self.process_html_parse_task(doc_id).await
                    }
                    TaskType::DocDownload { id: doc_id } => {
                        self.process_doc_download_task(doc_id, &task.id).await
                    }
                    TaskType::PicDownload { id: pic_id } => {
                        self.process_pic_download_task(pic_id).await
                    }
                    TaskType::CbzArchive { id: doc_id } => {
                        self.process_cbz_archive_task(doc_id).await
                    }
                    TaskType::ScanDir => self.process_scan_dir_task().await,
                    TaskType::RemoveCbz { id: cbz_id } => {
                        self.process_remove_cbz_task(cbz_id).await
                    }
                    TaskType::FSCbzAdded { path } => self.process_fs_cbz_added_task(path).await,
                    TaskType::FSCbzRemoved { path } => self.process_fs_cbz_removed_task(path).await,
                    TaskType::HtmlParseAll => self.process_html_parse_all_task(&task.id).await,
                };
                self.queue_state.unregister_active_task(&task.id).await;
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
                        task.mark_failed(err.to_string());
                        tracing::warn!(
                            "Worker {} processed task {} failed: {}",
                            self.worker_id,
                            task.id,
                            err
                        );
                    }
                }
                if !self.queue_state.update_task(task.clone()).await {
                    tracing::warn!(
                        "Worker {} can not update task {} to final state",
                        self.worker_id,
                        task.id
                    );
                }
                if let Err(err) = self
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
    async fn inner_process_html_parse(&self, doc: &Doc) -> Result<Option<String>> {
        let telegraph_post = self.http_client.parse_telegraph_post(&doc.url).await?;
        let doc = service::doc::update_parsed_doc(&self.db_pool, doc.id, telegraph_post).await?;
        let cover_pic = service::pic::get_cover_pic_by_doc_id(&self.db_pool, doc.id).await?;
        let cover_task = Task::new_pic_download_task(cover_pic.id);
        self.queue_state.enqueue(cover_task).await;
        Ok(doc.page_title)
    }
    async fn process_html_parse_task(&self, id: &i32) -> Result<Option<String>> {
        let doc = service::doc::get_doc_by_id(&self.db_pool, *id).await?;
        if doc.status == 1 && doc.page_title.is_some() {
            return Ok(doc.page_title);
        }
        self.inner_process_html_parse(&doc).await
    }
    async fn process_html_parse_all_task(&self, task_id: &str) -> Result<Option<String>> {
        let docs = service::doc::get_unparsed_docs(&self.db_pool).await?;
        let total = docs.len();
        let mut succeeded = 0;
        let mut progress = 0f64;
        for doc in docs {
            if doc.status == 0
                && let Err(_) = self.inner_process_html_parse(&doc).await
            {
                tracing::warn!(
                    "Worker {} process html parse task for doc {} failed",
                    self.worker_id,
                    doc.id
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
        let pic = service::pic::get_pic_by_id(&self.db_pool, *id).await?;
        let doc = service::doc::get_doc_by_id(&self.db_pool, pic.doc_id).await?;
        let total: usize = doc.page_count.map(|n| n as usize).unwrap_or(1);
        let last_path_segment = util::url_last_segment(&doc.url).unwrap_or_else(|| {
            tracing::warn!("Failed to extract URL segment from: {}", doc.url);
            doc.url.clone()
        });
        let save_dir = PathBuf::from(self.pic_dir.as_ref()).join(last_path_segment);
        util::ensure_dir_exists(&save_dir).await?;
        if self
            .inner_process_pic_download(&pic, total, &save_dir)
            .await
            .is_ok()
            && !service::pic::has_status_0_pics_by_doc_id(&self.db_pool, doc.id).await?
        {
            let _ = service::doc::update_doc_status(&self.db_pool, doc.id, 2).await;
        }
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
            service::pic::update_pic_status_by_id(&self.db_pool, pic.id, 1).await?;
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
            service::pic::update_pic_status_by_id(&self.db_pool, pic.id, 1).await?;
            Ok(Some(format!("Download Pic {} Successful", pic.id)))
        }
    }
    async fn process_doc_download_task(&self, id: &i32, task_id: &str) -> Result<Option<String>> {
        let doc = service::doc::get_doc_by_id(&self.db_pool, *id).await?;
        let last_path_segment = util::url_last_segment(&doc.url).unwrap_or_else(|| {
            tracing::warn!("Failed to extract URL segment from: {}", doc.url);
            doc.url.clone()
        });
        let save_dir = PathBuf::from(self.pic_dir.as_ref()).join(last_path_segment);
        util::ensure_dir_exists(&save_dir).await?;
        let pics = service::pic::get_pics_by_doc_id(&self.db_pool, *id).await?;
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
        if !service::pic::has_status_0_pics_by_doc_id(&self.db_pool, doc.id).await? {
            progress = 1.0;
            let _ = service::doc::update_doc_status(&self.db_pool, doc.id, 2).await;
        }
        self.queue_state
            .update_task_progress(task_id, progress)
            .await;
        Ok(Some(format!(
            "{},{}/{}",
            save_dir.to_str().unwrap(),
            succeeded,
            total
        )))
    }
    async fn process_cbz_archive_task(&self, id: &i32) -> Result<Option<String>> {
        let mut doc = service::doc::get_doc_by_id(&self.db_pool, *id).await?;
        let pics = service::pic::get_pics_by_doc_id(&self.db_pool, *id).await?;
        doc.page_count = Some(pics.len() as i16);
        let doc_xml: ComicInfo = ComicInfo::from(doc.clone());
        let mut xml = String::new();
        quick_xml::se::to_writer(&mut xml, &doc_xml).map_err(|e| {
            crate::Error::Message(format!("Failed to serialize ComicInfo Xml: {}", e))
        })?;
        let xml_with_decl = format!(r#"<?xml version="1.0" encoding="utf-8"?>{}"#, xml);
        let last_path_segment = util::url_last_segment(&doc.url).unwrap_or_else(|| {
            tracing::warn!("Failed to extract URL segment from: {}", doc.url);
            doc.url.clone()
        });
        util::ensure_dir_exists(self.cbz_dir.as_ref()).await?;
        let pic_dir = PathBuf::from(self.pic_dir.as_ref()).join(&last_path_segment);
        let cbz_filename = match (doc.writer, doc.title, doc.page_title) {
            (Some(writer), Some(title), _) => format!("[{}]{}", writer, title),
            (_, None, Some(page_title)) => page_title.to_string(),
            _ => last_path_segment.to_string(),
        };
        let cbz_full_filename = format!("{}.cbz", cbz_filename);
        let zip_file_path = PathBuf::from(self.cbz_dir.as_ref()).join(cbz_full_filename.clone());

        let zip_file_path_clone = zip_file_path.clone();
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
            let zip_file = std::fs::File::create(&zip_file_path_clone)?;
            let mut zip_writer = zip::ZipWriter::new(zip_file);
            let simple_options = SimpleFileOptions::default();

            zip_writer
                .start_file("ComicInfo.xml", simple_options)
                .map_err(crate::Error::msg)?;
            zip_writer.write_all(xml_with_decl_clone.as_bytes())?;

            for file in &files {
                let filename = file.file_name().unwrap().to_string_lossy().to_string();
                zip_writer
                    .start_file(&filename, simple_options)
                    .map_err(crate::Error::msg)?;
                let f = std::fs::File::open(file)?;
                let mut reader = BufReader::new(f);
                std::io::copy(&mut reader, &mut zip_writer)?;
            }

            zip_writer.finish().map_err(crate::Error::msg)?;
            Ok(())
        })
        .await
        .map_err(crate::Error::msg)?;

        result?;

        service::doc::update_doc_status(&self.db_pool, *id, 3).await?;
        let cbz_path = cbz_full_filename.clone();
        let cbz_option = service::cbz::get_cbz_by_path(&self.db_pool, cbz_path.clone()).await?;
        if let Some(cbz) = cbz_option {
            service::cbz::update_cbz(&self.db_pool, cbz.id, Some(*id)).await?;
        } else {
            service::cbz::create_cbz_with_doc_id(&self.db_pool, *id, cbz_path).await?;
        }
        Ok(None)
    }
    async fn process_scan_dir_task(&self) -> Result<Option<String>> {
        let dir = Path::new(self.cbz_dir.as_ref());
        let mut files = HashSet::new();
        scan_dir_recursive(dir, &mut files).await;
        for file in files {
            let filename = file.file_name().unwrap().to_string_lossy().to_string();
            let cbz_in_db = service::cbz::get_cbz_by_path(&self.db_pool, filename.clone()).await?;
            if cbz_in_db.is_none() {
                service::cbz::create_cbz(&self.db_pool, filename).await?;
            }
        }
        Ok(None)
    }
    async fn process_remove_cbz_task(&self, cbz_id: &i32) -> Result<Option<String>> {
        let cbz = service::cbz::get_cbz_by_id(&self.db_pool, *cbz_id).await?;
        let cbz_path = PathBuf::from(self.cbz_dir.as_ref()).join(cbz.path);
        if let Err(err) = std::fs::remove_file(cbz_path) {
            tracing::warn!("Remove cbz {} failed: {}", cbz_id, err);
        }
        service::cbz::remove_cbz_by_id(&self.db_pool, *cbz_id).await?;
        Ok(None)
    }
    async fn process_fs_cbz_added_task(&self, path: &str) -> Result<Option<String>> {
        let cbz_in_db = service::cbz::get_cbz_by_path(&self.db_pool, path.to_string()).await?;
        if cbz_in_db.is_none() {
            service::cbz::create_cbz(&self.db_pool, path.to_string()).await?;
        }
        Ok(None)
    }
    async fn process_fs_cbz_removed_task(&self, path: &str) -> Result<Option<String>> {
        let cbz_in_db = service::cbz::get_cbz_by_path(&self.db_pool, path.to_string()).await?;
        if let Some(cbz) = cbz_in_db {
            service::cbz::remove_cbz_by_id(&self.db_pool, cbz.id).await?;
        }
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

pub async fn start_background_workers(state: AppState, configuration: Arc<Settings>) {
    let worker_count = configuration.worker.count;
    tracing::info!("Start {} worker(s)", worker_count);
    for worker_id in 0..worker_count {
        let worker = TaskWorker::new(&state, worker_id);
        tokio::spawn(async move {
            worker.start().await;
        });
    }
}
pub async fn start_auto_cleanup_task(state: AppState, configuration: Arc<Settings>) {
    let cleanup_interval = configuration.worker.auto_cleanup_interval_secs;
    let max_completed_tasks = configuration.worker.max_completed_tasks;
    tokio::spawn(async move {
        let mut shutdown_rx = state.shutdown.get_shutdown_rx();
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
                    let removed_count = state.queue_state.cleanup_completed_tasks(max_completed_tasks).await;
                    if removed_count > 0{
                        tracing::info!("{} tasks cleaned", removed_count);
                        let tasks = state.queue_state.get_tasks().await;
                        let remaining_completed = tasks.iter().filter(|t| matches!(t.status, TaskStatus::Completed)).count();
                        tracing::info!("{} tasks remaining, {} tasks total.",  remaining_completed,tasks.len());
                    }
                }
            }
        }
    });
}
enum FsEvent {
    CbzAdded(String),
    CbzRemoved(String),
}

pub async fn setup_fs_monitor(state: AppState, configuration: Arc<Settings>) {
    let cbz_dir = configuration.cbz_dir.clone();
    let result = util::ensure_dir_exists(&cbz_dir).await;
    if let Err(err) = result {
        tracing::error!("Failed to ensure cbz dir exists: {:?}", err);
        return;
    }
    state.queue_state.enqueue(Task::new_scan_dir_task()).await;

    let (fs_tx, mut fs_rx) = mpsc::channel::<FsEvent>(256);

    {
        let queue_state = state.queue_state.clone();
        tokio::spawn(async move {
            while let Some(event) = fs_rx.recv().await {
                match event {
                    FsEvent::CbzAdded(filename) => {
                        let task = Task::new_fs_cbz_added_task(filename);
                        queue_state.enqueue(task).await;
                    }
                    FsEvent::CbzRemoved(filename) => {
                        let task = Task::new_fs_cbz_removed_task(filename);
                        queue_state.enqueue(task).await;
                    }
                }
            }
        });
    }

    let watch_path = Path::new(&cbz_dir);
    let mut watcher = match notify::recommended_watcher(move |evt: Result<Event, notify::Error>| {
        if let Ok(event) = evt {
            match event.kind {
                EventKind::Create(CreateKind::File) => {
                    for path in event.paths {
                        if path.extension() == Some("cbz".as_ref()) {
                            let filename = path.file_name().unwrap().to_string_lossy().to_string();
                            if let Err(e) = fs_tx.try_send(FsEvent::CbzAdded(filename)) {
                                tracing::warn!(
                                    "FS event channel full, dropping cbz added event: {:?}",
                                    e
                                );
                            }
                        }
                    }
                }
                EventKind::Remove(RemoveKind::File) => {
                    for path in event.paths {
                        if path.extension() == Some("cbz".as_ref()) {
                            let filename = path.file_name().unwrap().to_string_lossy().to_string();
                            if let Err(e) = fs_tx.try_send(FsEvent::CbzRemoved(filename)) {
                                tracing::warn!(
                                    "FS event channel full, dropping cbz removed event: {:?}",
                                    e
                                );
                            }
                        }
                    }
                }
                _ => {}
            }
        }
    }) {
        Ok(w) => w,
        Err(err) => {
            tracing::error!("Failed to create fs watcher: {:?}", err);
            return;
        }
    };

    if let Err(err) = watcher.watch(watch_path, RecursiveMode::Recursive) {
        tracing::error!("Failed to watch dir {:?}: {:?}", watch_path, err);
        return;
    }

    tracing::info!("FS monitor watching dir: {:?}", watch_path);
    let mut fs_watcher = state.fs_watcher.lock().await;
    *fs_watcher = Some(watcher);
}

pub async fn stop_fs_monitor(state: AppState) {
    if let Some(w) = state.fs_watcher.lock().await.take() {
        drop(w);
    }
}

async fn scan_dir_recursive(dir_path: &Path, files: &mut HashSet<PathBuf>) {
    if !dir_path.is_dir() {
        tracing::error!("dir not exists: {:?}", dir_path);
        return;
    }
    let entries = match std::fs::read_dir(dir_path) {
        Ok(entries) => entries,
        Err(err) => {
            tracing::error!("Failed to read dir {:?}: {}", dir_path, err);
            return;
        }
    };

    for entry in entries {
        let entry = match entry {
            Ok(e) => e,
            Err(err) => {
                tracing::error!("Failed to read entry: {}", err);
                continue;
            }
        };
        let path = entry.path();

        if path.is_dir() {
            let fut = Box::pin(scan_dir_recursive(&path, files));
            fut.await;
        } else if path.is_file() && path.extension() == Some("cbz".as_ref()) {
            files.insert(path);
        }
    }
}
