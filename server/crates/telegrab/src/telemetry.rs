use serde::{Deserialize, Serialize};
use serde_variant::to_variant_name;
use tracing_subscriber::{
    EnvFilter, Layer, Registry,
    fmt::{self, MakeWriter},
    layer::SubscriberExt,
    util::SubscriberInitExt,
};

use crate::configuration::LoggerSettings;

#[derive(Debug, Default, Clone, Deserialize, Serialize)]
pub enum LogLevel {
    /// The "off" level.
    #[serde(rename = "off")]
    Off,
    /// The "trace" level.
    #[serde(rename = "trace")]
    Trace,
    /// The "debug" level.
    #[serde(rename = "debug")]
    Debug,
    /// The "info" level.
    #[serde(rename = "info")]
    #[default]
    Info,
    /// The "warn" level.
    #[serde(rename = "warn")]
    Warn,
    /// The "error" level.
    #[serde(rename = "error")]
    Error,
}

#[derive(Debug, Default, Clone, Deserialize, Serialize)]
pub enum Format {
    #[serde(rename = "compact")]
    #[default]
    Compact,
    #[serde(rename = "pretty")]
    Pretty,
    #[serde(rename = "json")]
    Json,
}

// Implement Display trait for LogLevel to enable pretty printing
impl std::fmt::Display for LogLevel {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        to_variant_name(self).expect("only enum supported").fmt(f)
    }
}

// Function to initialize the logger based on the provided configuration
const MODULE_WHITELIST: &[&str] = &["tower_http", "sqlx::query", "telegrab"];

/// Install a global panic hook that logs the panic message, location and a
/// filtered backtrace to **stderr** (always visible in journald), plus a
/// structured `tracing` record when the subscriber is up.
///
/// The release profile uses `panic = "abort"`, so an *unlogged* panic is
/// exactly the "process disappeared without a reason" mystery on production.
/// This hook is the single source of truth for panic-related exits.
///
/// Must be installed as early as possible in `main` — before configuration
/// loading — so even pre-telemetry panics leave a trace.
pub fn install_panic_hook() {
    std::panic::set_hook(Box::new(|info| {
        let location = info
            .location()
            .map(|l| format!("{}:{}:{}", l.file(), l.line(), l.column()))
            .unwrap_or_else(|| "<unknown>".to_string());
        let thread = std::thread::current();
        let thread_name = thread.name().unwrap_or("<unnamed>").to_string();
        let payload = info
            .payload()
            .downcast_ref::<&str>()
            .map(|s| (*s).to_string())
            .or_else(|| info.payload().downcast_ref::<String>().cloned())
            .unwrap_or_else(|| "non-string panic payload".to_string());

        eprintln!("\nPANIC in thread '{thread_name}' at {location}:\n  {payload}");
        let backtrace = std::backtrace::Backtrace::force_capture();
        crate::backtrace::print_backtrace_to_stderr(&backtrace);
        eprintln!("process is exiting because of the panic above (release builds abort)");

        // Structured record for log aggregation (no-op before tracing init).
        tracing::error!(
            target: "panic",
            message = %payload,
            panic_location = %location,
            panic_thread = %thread_name,
            "panic captured; process will exit"
        );
    }));
}

pub fn init(logger_settings: &LoggerSettings) {
    let mut layers: Vec<Box<dyn Layer<Registry> + Sync + Send>> = Vec::new();
    let stdout_layer = init_layer(std::io::stdout, &logger_settings.format, true);
    layers.push(stdout_layer);
    let env_filter = init_env_filter(&logger_settings.level);
    tracing_subscriber::registry()
        .with(layers)
        .with(env_filter)
        .init();
}

fn init_env_filter(level: &LogLevel) -> EnvFilter {
    EnvFilter::try_from_default_env()
        .or_else(|_| {
            EnvFilter::try_new(
                MODULE_WHITELIST
                    .iter()
                    .map(|m| format!("{m}={level}"))
                    .chain(std::iter::once(format!("{}={}", "telegrab", level)))
                    .collect::<Vec<_>>()
                    .join(","),
            )
        })
        .expect("logger initialization failed")
}

fn init_layer<W2>(
    make_writer: W2,
    format: &Format,
    ansi: bool,
) -> Box<dyn Layer<Registry> + Sync + Send>
where
    W2: for<'writer> MakeWriter<'writer> + Sync + Send + 'static,
{
    match format {
        Format::Compact => fmt::Layer::default()
            .with_ansi(ansi)
            .with_writer(make_writer)
            .compact()
            .boxed(),
        Format::Pretty => fmt::Layer::default()
            .with_ansi(ansi)
            .with_writer(make_writer)
            .pretty()
            .boxed(),
        Format::Json => fmt::Layer::default()
            .with_ansi(ansi)
            .with_writer(make_writer)
            .json()
            .boxed(),
    }
}
