use mimalloc::MiMalloc;
use std::process::ExitCode;
use std::sync::Arc;

#[global_allocator]
static GLOBAL: MiMalloc = MiMalloc;

use telegrab::state::AppState;
use telegrab::{
    Result,
    configuration::get_configuration,
    startup::run_app_until_stopped,
    telemetry,
    worker::{setup_fs_monitor, start_auto_cleanup_task, start_background_workers},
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

    let application_task = tokio::spawn(run_app_until_stopped(
        app_state.clone(),
        configuration.clone(),
    ));
    tokio::spawn(start_background_workers(
        app_state.clone(),
        configuration.clone(),
    ));
    tokio::spawn(start_auto_cleanup_task(
        app_state.clone(),
        configuration.clone(),
    ));
    tokio::spawn(setup_fs_monitor(app_state.clone(), configuration.clone()));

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
