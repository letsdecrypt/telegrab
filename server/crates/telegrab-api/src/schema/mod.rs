mod album_admin_query;
mod album_mutation;
mod album_query;
mod cache_models;
pub mod helper;
mod image_query;
mod integrity_query;
mod node_query;
mod root_schema;
mod stats_query;
mod tag_mutation;
mod tag_query;
mod task_mutation;
mod task_query;
mod task_subscription;

use helper::*;

pub use root_schema::GallerySchema;
pub use root_schema::attach_request_loaders;
pub use root_schema::create_schema;

use async_graphql::{Context, ErrorExtensions};

/// Per-request admin authentication flag injected by the HTTP layer.
///
/// The HTTP GraphQL handler always injects this; other entry points (e.g. the
/// schema export binary) do not. Absence means "not governed by HTTP auth"
/// and stays permissive.
pub struct AdminAuth {
    pub is_admin: bool,
}

impl AdminAuth {
    /// Guard for mutation resolvers. Fails the field with `unauthorized`
    /// when the request did not present the configured admin token.
    pub fn require(ctx: &Context<'_>) -> async_graphql::Result<()> {
        match ctx.data_opt::<AdminAuth>() {
            None => Ok(()),
            Some(auth) if auth.is_admin => Ok(()),
            Some(_) => Err(async_graphql::Error::new(
                "unauthorized: a valid X-Admin-Token header is required for mutations",
            )
            .extend_with(|_, e| e.set("code", "UNAUTHORIZED"))),
        }
    }
}
