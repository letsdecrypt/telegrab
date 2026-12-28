use errors::Error;

pub mod backtrace;
pub mod configuration;
pub mod controller;
pub mod errors;
pub use telegrab_task::graceful;
pub mod listener;
pub mod middleware;
pub mod schema;
pub mod shutdown_signal;
pub mod startup;
pub mod state;
pub mod systemd;
pub mod telemetry;

pub type Result<T, E = Error> = std::result::Result<T, E>;
