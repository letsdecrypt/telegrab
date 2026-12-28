//! Filesystem monitor for the CBZ directory.
//!
//! Watches the cbz dir with `notify`, translates create/remove events into
//! queue tasks (`FSCbzAdded` / `FSCbzRemoved`), and keeps the watcher alive
//! inside the [`TaskContext`] until shutdown.

use crate::TaskContext;
use notify::event::{CreateKind, RemoveKind};
use notify::{Event, EventKind, RecursiveMode, Watcher};
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use telegrab_fx::util;
use telegrab_model::entity::task::Task;
use tokio::sync::mpsc;

enum FsEvent {
    CbzAdded(String),
    CbzRemoved(String),
}

/// Set up the recursive CBZ directory watch and enqueue an initial ScanDir
/// task so pre-existing files are discovered on startup.
pub async fn setup_fs_monitor(ctx: TaskContext) {
    let cbz_dir = ctx.cbz_dir.as_ref().clone();
    if let Err(err) = util::ensure_dir_exists(&cbz_dir).await {
        tracing::error!("Failed to ensure cbz dir exists: {:?}", err);
        return;
    }
    ctx.queue_state.enqueue(Task::new_scan_dir_task()).await;

    let (fs_tx, mut fs_rx) = mpsc::channel::<FsEvent>(256);

    {
        let queue_state = ctx.queue_state.clone();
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
                            let Some(name) = path.file_name() else {
                                tracing::warn!("ignore cbz path without file name: {:?}", path);
                                continue;
                            };
                            let filename = name.to_string_lossy().to_string();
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
                            let Some(name) = path.file_name() else {
                                tracing::warn!("ignore cbz path without file name: {:?}", path);
                                continue;
                            };
                            let filename = name.to_string_lossy().to_string();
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
    let mut fs_watcher = ctx.fs_watcher.lock().await;
    *fs_watcher = Some(watcher);
}

/// Drop the filesystem watcher (normally unnecessary: dropping the
/// TaskContext achieves the same).
pub async fn stop_fs_monitor(ctx: TaskContext) {
    if let Some(w) = ctx.fs_watcher.lock().await.take() {
        drop(w);
    }
}

pub(crate) async fn scan_dir_recursive(dir_path: &Path, files: &mut HashSet<PathBuf>) {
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
