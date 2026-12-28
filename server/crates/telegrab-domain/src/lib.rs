//! Pure domain rules for telegrab.
//!
//! This crate must stay free of I/O and infrastructure dependencies
//! (no sqlx, async-graphql, reqwest, redis, filesystem or database access).

pub mod album_rules;
pub mod download_rules;
pub mod pagination;
#[cfg(feature = "tag_rules")]
pub mod tag_rules;
pub mod task_rules;
