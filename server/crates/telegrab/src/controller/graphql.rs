use crate::schema::helper::StoragePaths;
use crate::schema::{AdminAuth, GallerySchema, attach_request_loaders, create_schema};
use crate::state::AppState;
use async_graphql::http::GraphiQLSource;
use async_graphql_axum::{GraphQLRequest, GraphQLResponse, GraphQLSubscription};
use axum::extract::State;
use axum::http::header::{self, HeaderMap};
use axum::{
    Router,
    response::{self, IntoResponse},
    routing::get,
};
use std::sync::Arc;

/// Admin-token header name
pub const ADMIN_TOKEN_HEADER: &str = "x-admin-token";

pub fn routers(state: &AppState) -> Router<AppState> {
    let schema = Arc::new(create_schema(
        state.db_pool.clone(),
        state.queue_state.clone(),
        Arc::new(StoragePaths {
            pic_dir: state.pic_dir.as_ref().clone(),
            cbz_dir: state.cbz_dir.as_ref().clone(),
        }),
    ));
    // Subscriptions are read-only (GraphQL-over-WS only allows subscription
    // operations), so the WS service needs no admin authentication.
    let subscription_service = GraphQLSubscription::new(schema.as_ref().clone());

    let post_schema = schema.clone();
    let export_schema = schema;
    Router::new()
        .route(
            "/",
            get(graphiql).post(
                move |state: State<AppState>, headers: HeaderMap, req: GraphQLRequest| {
                    graphql_post(post_schema.clone(), state, headers, req)
                },
            ),
        )
        .route_service("/ws", subscription_service)
        .route(
            "/schema",
            get(move || async move {
                let sdl_content = export_schema.sdl();
                let response_headers = [
                    (header::CONTENT_TYPE, "application/graphql; charset=utf-8"),
                    (
                        header::CONTENT_DISPOSITION,
                        "attachment; filename=\"schema.graphql\"",
                    ),
                    (
                        header::CONTENT_ENCODING,
                        "charset=UTF-8",
                    ),
                ]
                .map(|(k, v)| (k, axum::http::HeaderValue::from_static(v)));
                (response_headers, sdl_content)
            }),
        )
}

async fn graphiql() -> impl IntoResponse {
    response::Html(
        GraphiQLSource::build()
            .endpoint("/graphql")
            .subscription_endpoint("/graphql/ws")
            .finish(),
    )
}

/// GraphQL entry (POST and GET) with admin-token authentication.
///
/// Compares the `X-Admin-Token` header against the configured token and
/// injects the verdict as `AdminAuth` request data; every mutation resolver
/// enforces it (see `AdminAuth::require`). When authentication is disabled
/// (no configured token) everything is authorized. Queries and subscriptions
/// stay public.
async fn graphql_post(
    schema: Arc<GallerySchema>,
    State(state): State<AppState>,
    headers: HeaderMap,
    req: GraphQLRequest,
) -> GraphQLResponse {
    let presented = headers
        .get(ADMIN_TOKEN_HEADER)
        .and_then(|v| v.to_str().ok());
    let is_admin = match state.admin_token.as_deref() {
        None => true,
        Some(configured) => presented == Some(configured),
    };
    let request = req.0.data(AdminAuth { is_admin });
    let pool = std::sync::Arc::new(state.db_pool.clone());
    let request = attach_request_loaders(&pool, request);
    let batch = async_graphql::BatchResponse::Single(schema.execute(request).await);
    GraphQLResponse(batch)
}
