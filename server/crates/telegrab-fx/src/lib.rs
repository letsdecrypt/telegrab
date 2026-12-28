//! FX layer: concrete interactions with the outside world.
//!
//! Owns database queries (`db`), HTTP fetch (`fetch`), CBZ archive
//! (`archive`), filesystem utilities (`util`) and OPDS helpers (`opds`).
//! Depends on `telegrab-model` and `telegrab-domain`, never on flows/api.

#[cfg(feature = "archive")]
pub mod archive;
#[cfg(feature = "cache")]
pub mod cache;
#[cfg(feature = "db")]
pub mod db;
#[cfg(feature = "fetch")]
pub mod fetch;
#[cfg(feature = "integrity")]
pub mod integrity;
#[cfg(feature = "opds")]
pub mod opds;
#[cfg(feature = "util")]
pub mod util;
