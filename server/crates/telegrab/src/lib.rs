use errors::Error;

pub mod backtrace;
pub mod configuration;
pub mod controller;
pub mod errors;
pub use telegrab_core::runtime::graceful;
pub mod listener;
pub mod middleware;
pub mod schema;
pub use telegrab_core::service;
pub mod shutdown_signal;
pub mod startup;
pub mod state;
pub mod telemetry;

pub type Result<T, E = Error> = std::result::Result<T, E>;
