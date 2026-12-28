//! FX layer: concrete interactions with the outside world.
//!
//! Owns database queries (`db`), HTTP fetch (`fetch`), CBZ archive
//! (`archive`), filesystem utilities (`util`) and OPDS helpers (`opds`).
//! Depends on `telegrab-model` and `telegrab-domain`, never on flows/api.

pub mod archive;
pub mod cache;
pub mod db;
pub mod fetch;
pub mod integrity;
pub mod opds;
pub mod util;
