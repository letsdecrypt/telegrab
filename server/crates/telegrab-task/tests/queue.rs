//! Queue state unit tests (memory-only; no persistence pool attached).

use telegrab_model::entity::task::{Task, TaskStatus};
use telegrab_task::QueueState;

#[tokio::test]
async fn enqueue_then_dequeue_honors_type_priority() {
    let q = QueueState::new(100);
    q.enqueue(Task::new_scan_dir_task()).await;
    q.enqueue(Task::new_html_parse_task(7)).await;

    assert_eq!(q.size().await, 2);
    let first = q.dequeue().await.unwrap();
    let second = q.dequeue().await.unwrap();
    // Higher-priority task types are dequeued first.
    assert!(matches!(
        first.task_type,
        telegrab_model::entity::task::TaskType::HtmlParse { id: 7 }
    ));
    assert!(matches!(
        second.task_type,
        telegrab_model::entity::task::TaskType::ScanDir
    ));
    assert!(q.dequeue().await.is_none());
}

#[tokio::test]
async fn task_store_tracks_lifecycle_states() {
    let q = QueueState::new(100);
    let mut task = Task::new_html_parse_task(1);
    q.enqueue(task.clone()).await;

    task.mark_processing();
    assert!(q.update_task(task.clone()).await);
    let stored = q.get_task(&task.id).await.unwrap();
    assert_eq!(stored.status, TaskStatus::Processing);

    task.mark_completed(Some("done".into()));
    q.update_task(task.clone()).await;
    let stored = q.get_task(&stored.id).await.unwrap();
    assert_eq!(stored.status, TaskStatus::Completed);
    assert_eq!(stored.result.as_deref(), Some("done"));
}

#[tokio::test]
async fn doc_active_lookup_matches_doc_tasks() {
    let q = QueueState::new(100);
    let task = Task::new_doc_download_task(42);
    q.enqueue(task.clone()).await;

    // queued but not started: findable in queue, not yet "active"
    assert!(q.find_album_in_queue(42).await.is_some());
    assert!(!q.is_album_active(42).await);

    // once a worker registers it, it becomes active
    q.register_active_task(&task, 0).await;
    assert!(q.is_album_active(42).await);
    assert!(!q.is_album_active(43).await);

    q.unregister_active_task(&task.id).await;
    assert!(!q.is_album_active(42).await);
}

#[tokio::test]
async fn cleanup_prunes_completed_beyond_keep_recent() {
    let q = QueueState::new(100);
    for i in 0..5 {
        let mut task = Task::new_pic_download_task(i);
        task.mark_completed(Some("ok".into()));
        q.seed_history(task).await;
    }
    let removed = q.cleanup_completed_tasks(2).await;
    assert_eq!(removed, 3);
    assert_eq!(q.get_tasks().await.len(), 2);
}

#[tokio::test]
async fn clear_empties_pending_queue() {
    let q = QueueState::new(100);
    q.enqueue(Task::new_scan_dir_task()).await;
    q.enqueue(Task::new_html_parse_all_task()).await;
    let cleared = q.clear().await;
    assert_eq!(cleared.len(), 2);
    assert_eq!(q.size().await, 0);
}

#[tokio::test]
async fn cancel_pending_task_removes_it_from_queue() {
    let q = QueueState::new(100);
    let task = Task::new_html_parse_task(5);
    let id = task.id.clone();
    q.enqueue(task).await;
    assert_eq!(q.size().await, 1);

    let cancelled = q.cancel_task(&id).await.unwrap();
    assert!(matches!(cancelled.status, TaskStatus::Cancelled));
    assert_eq!(q.size().await, 0);
    // store still holds it as history
    assert!(matches!(
        q.get_task(&id).await.unwrap().status,
        TaskStatus::Cancelled
    ));
}

#[tokio::test]
async fn cancel_unknown_or_finished_task_is_rejected() {
    let q = QueueState::new(100);
    assert!(q.cancel_task("no-such-id").await.is_err());

    let mut task = Task::new_scan_dir_task();
    task.mark_completed(None);
    q.seed_history(task.clone()).await;
    assert!(q.cancel_task(&task.id).await.is_err());
}

#[tokio::test]
async fn cancel_running_task_is_rejected() {
    let q = QueueState::new(100);
    let task = Task::new_html_parse_task(1);
    q.enqueue(task.clone()).await;
    q.dequeue().await; // worker took it
    q.register_active_task(&task, 0).await;
    assert!(q.cancel_task(&task.id).await.is_err());
}

#[tokio::test]
async fn retry_failed_task_requeues_and_counts_retries() {
    let q = QueueState::new(100);
    let mut task = Task::new_doc_download_task(3);
    task.mark_failed("boom".into());
    q.seed_history(task.clone()).await;
    assert!(matches!(
        q.get_task(&task.id).await.unwrap().status,
        TaskStatus::Failed
    ));

    let retried = q.retry_task(&task.id).await.unwrap();
    assert!(matches!(retried.status, TaskStatus::Pending));
    assert_eq!(retried.retry_count, 1);
    assert!(retried.error.is_none());
    // back in the pending queue
    assert_eq!(q.size().await, 1);

    // retrying a Pending task is rejected
    assert!(q.retry_task(&task.id).await.is_err());
}

#[tokio::test]
async fn enqueue_deduplicates_by_type_and_target() {
    let q = QueueState::new(100);
    let first = q.enqueue(Task::new_html_parse_task(7)).await;
    let second = q.enqueue(Task::new_html_parse_task(7)).await;
    assert_eq!(first.id, second.id);
    assert_eq!(q.size().await, 1);

    // Different task type for the same album is NOT a duplicate.
    let download = q.enqueue(Task::new_doc_download_task(7)).await;
    assert_ne!(first.id, download.id);
    assert_eq!(q.size().await, 2);

    // Global singleton task type deduplicates even without an id.
    let scan1 = q.enqueue(Task::new_scan_dir_task()).await;
    let scan2 = q.enqueue(Task::new_scan_dir_task()).await;
    assert_eq!(scan1.id, scan2.id);
    assert_eq!(q.size().await, 3);
}

#[tokio::test]
async fn enqueue_deduplicates_against_processing_tasks() {
    let q = QueueState::new(100);
    let mut task = Task::new_pic_download_task(42);
    let first = q.enqueue(task.clone()).await;
    let dequeued = q.dequeue().await.unwrap();
    assert_eq!(dequeued.id, first.id);
    task.mark_processing();
    assert!(q.update_task(task.clone()).await);

    let duplicate = q.enqueue(Task::new_pic_download_task(42)).await;
    assert_eq!(duplicate.id, task.id);
    assert_eq!(q.size().await, 0);
}

#[tokio::test]
async fn update_task_rejects_invalid_state_transitions() {
    let q = QueueState::new(100);
    let mut task = Task::new_scan_dir_task();
    task.mark_completed(None);
    q.seed_history(task.clone()).await;

    task.mark_processing();
    assert!(!q.update_task(task).await);
}

#[tokio::test]
async fn priority_and_per_type_concurrency_limits() {
    use std::collections::HashMap;
    use telegrab_task::TaskKind;

    let limits = HashMap::from([
        (TaskKind::PicDownload, 1usize),
        (TaskKind::HtmlParse, 1usize),
    ]);
    let q = QueueState::new(100).with_concurrency_limits(limits);
    let _pic1 = q.enqueue(Task::new_pic_download_task(1)).await;
    let pic2 = q.enqueue(Task::new_pic_download_task(2)).await;
    let html = q.enqueue(Task::new_html_parse_task(9)).await;

    // Higher-priority type is dequeued first despite being enqueued later.
    let first = q.dequeue().await.unwrap();
    assert_eq!(first.id, html.id);

    // Only one PicDownload may run at a time.
    let second = q.dequeue().await.unwrap();
    assert_ne!(second.id, pic2.id);
    assert!(q.dequeue().await.is_none());

    // Releasing the slot allows the next PicDownload to start.
    q.release_task_kind(TaskKind::PicDownload);
    let third = q.dequeue().await.unwrap();
    assert_eq!(third.id, pic2.id);
}
