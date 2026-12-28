use crate::state::AppState;
use axum::Json;
use axum::extract::State;
use axum::http::StatusCode;
use axum::response::IntoResponse;
use serde::Serialize;

pub async fn health() -> impl IntoResponse {
    "OK"
}

pub async fn live() -> impl IntoResponse {
    "OK"
}

#[derive(Serialize)]
struct ReadyResponse {
    status: &'static str,
    database: &'static str,
    cache: &'static str,
}

pub async fn ready(State(state): State<AppState>) -> impl IntoResponse {
    let db_ok = sqlx::query("SELECT 1")
        .execute(&state.db_pool)
        .await
        .is_ok();
    let body = ReadyResponse {
        status: if db_ok { "ready" } else { "unavailable" },
        database: if db_ok { "ok" } else { "unavailable" },
        cache: state.cache.status().as_str(),
    };
    if db_ok {
        (StatusCode::OK, Json(body))
    } else {
        (StatusCode::SERVICE_UNAVAILABLE, Json(body))
    }
}
