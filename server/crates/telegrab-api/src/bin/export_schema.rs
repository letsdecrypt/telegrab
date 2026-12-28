//! Print the GraphQL SDL to stdout without running a server.
//!
//! Used by `scripts/sync-schema.sh` and CI to keep `web/schema.graphql`
//! in sync with the actual server schema. No database connection is
//! established (lazy pool) — SDL generation is pure.

use sqlx_postgres::{PgConnectOptions, PgPoolOptions};
use std::sync::Arc;
use telegrab_api::schema::create_schema;
use telegrab_api::schema::helper::StoragePaths;
use telegrab_fx::cache::CacheClient;
use telegrab_task::QueueState;

#[tokio::main]
async fn main() {
    // Lazy pool: create_schema only needs a pool value for the DataLoaders,
    // SDL export never queries the database.
    let options = PgConnectOptions::new();
    let pool = PgPoolOptions::new()
        .acquire_timeout(std::time::Duration::from_secs(1))
        .connect_lazy_with(options);
    let schema = create_schema(
        pool,
        Arc::new(QueueState::default()),
        Arc::new(StoragePaths {
            pic_dir: String::new(),
            cbz_dir: String::new(),
        }),
        CacheClient::disabled(),
    );
    println!("{}", schema.sdl());
}
