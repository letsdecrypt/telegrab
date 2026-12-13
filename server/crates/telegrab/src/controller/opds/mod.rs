pub mod v1;
pub mod v2;

use crate::state::AppState;
use axum::Router;

pub fn routers() -> Router<AppState> {
    Router::new()
        .nest("/v1", v1::routers())
        .nest("/v2", v2::routers())
}
