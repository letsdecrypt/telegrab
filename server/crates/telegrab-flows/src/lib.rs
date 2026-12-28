//! Business flow orchestration.
//!
//! Transitional state after the DFE crate split: existing service functions
//! are moved here first; Phase 4 will enforce the strict DFE contract
//! (reads/plans only) and move side effects/transactions to api/worker.

pub mod album_flow;
pub mod download_flow;
mod helper;
pub mod parse_flow;
pub mod tag_flow;
pub mod task_flow;
