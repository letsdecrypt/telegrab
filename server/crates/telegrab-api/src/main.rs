use mimalloc::MiMalloc;
use std::process::ExitCode;
use std::sync::Arc;

#[global_allocator]
static GLOBAL: MiMalloc = MiMalloc;

use telegrab_api::state::AppState;
use telegrab_api::{
    Result, configuration::get_configuration, startup::run_app_until_stopped, telemetry,
};
use telegrab_task::{
    TaskContext, setup_fs_monitor, start_auto_cleanup_task, start_background_workers,
};
use tokio::task::JoinError;

/// Every exit path of the process must leave a log line stating the reason.
/// This is the answer to "the process exited on production, but why?".
#[tokio::main]
async fn main() -> ExitCode {
    // Install first, so even pre-telemetry panics (e.g. config parsing) are
    // logged with location + backtrace.
    telemetry::install_panic_hook();

    let configuration = match get_configuration() {
        Ok(c) => Arc::new(c),
        Err(e) => {
            // tracing is not initialized yet; stderr always reaches journald.
            eprintln!("Failed to read configuration: {e}");
            return ExitCode::FAILURE;
        }
    };
    telemetry::init(&configuration.logger);

    let app_state = match AppState::build(&configuration).await {
        Ok(state) => state,
        Err(e) => {
            tracing::error!(
                exit.reason = %e,
                exit.details = ?e,
                "failed to build application state, exiting"
            );
            return ExitCode::FAILURE;
        }
    };

    // Optional cache: if configured but unreachable, retry in the background.
    app_state.cache.spawn_reconnect();

    // Task runtime (workers, cleanup loop, fs monitor) lives in telegrab-task,
    // decoupled from the HTTP server state.
    let task_ctx = TaskContext::new(
        app_state.queue_state.clone(),
        app_state.shutdown.clone(),
        app_state.http_client.clone(),
        app_state.db_pool.clone(),
        app_state.cache.clone(),
        app_state.pic_dir.clone(),
        app_state.cbz_dir.clone(),
    );
    // Bring persisted tasks back into the live queue before workers start.
    if let Err(e) = telegrab_task::persist::rehydrate(
        &app_state.queue_state,
        &app_state.db_pool,
        configuration.worker.max_completed_tasks,
    )
    .await
    {
        tracing::warn!(exit.reason = %e, "failed to rehydrate persisted tasks");
    }
    tokio::spawn(start_background_workers(
        task_ctx.clone(),
        configuration.worker.count,
    ));
    tokio::spawn(start_auto_cleanup_task(
        task_ctx.clone(),
        configuration.worker.auto_cleanup_interval_secs,
        configuration.worker.max_completed_tasks,
    ));
    tokio::spawn(setup_fs_monitor(task_ctx));

    telegrab_api::systemd::spawn_watchdog();

    let application_task = tokio::spawn(run_app_until_stopped(
        app_state.clone(),
        configuration.clone(),
    ));

    tracing::info!("telegrab server is up");
    let outcome = application_task.await;
    let code = report_exit("API server", outcome);
    tracing::info!("process exiting with code {}", code == ExitCode::SUCCESS);
    code
}

fn report_exit(task_name: &str, outcome: std::result::Result<Result<()>, JoinError>) -> ExitCode {
    match outcome {
        Ok(Ok(())) => {
            tracing::info!("{task_name} has exited normally");
            ExitCode::SUCCESS
        }
        Ok(Err(e)) => {
            tracing::error!(
                exit.reason = %e,
                exit.details = ?e,
                "{task_name} exited with an error"
            );
            ExitCode::FAILURE
        }
        Err(e) => {
            tracing::error!(
                exit.reason = %e,
                exit.details = ?e,
                exit.cancelled = e.is_cancelled(),
                "{task_name} task panicked or was cancelled; \
                 see the PANIC record above for the root cause"
            );
            ExitCode::FAILURE
        }
    }
}
