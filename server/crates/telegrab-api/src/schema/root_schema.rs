use crate::schema::ArcPgPool;
use crate::schema::album_admin_query::AlbumAdminQuery;
use crate::schema::album_mutation::AlbumMutation;
use crate::schema::album_query::{AlbumLoader, AlbumQuery, TagsForAlbumLoader};
use crate::schema::helper::{ArcStates, ArcStoragePaths};
use crate::schema::image_query::{ImageLoader, ImageQuery};
use crate::schema::integrity_query::{IntegrityMutation, IntegrityQuery};
use crate::schema::node_query::NodeQuery;
use crate::schema::stats_query::StatsQuery;
use crate::schema::tag_mutation::TagMutation;
use crate::schema::tag_query::{AlbumsForTagLoader, TagLoader, TagQuery};
use crate::schema::task_mutation::TaskMutation;
use crate::schema::task_query::TaskQuery;
use crate::schema::task_subscription::TaskSubscription;
use async_graphql::dataloader::{DataLoader, LruCache};
use async_graphql::runtime::{TokioSpawner, TokioTimer};
use async_graphql::{MergedObject, MergedSubscription, Request, Schema};
use telegrab_fx::cache::CacheClient;

pub type GallerySchema = Schema<QueryRoot, MutationRoot, SubscriptionRoot>;
#[derive(MergedObject, Default)]
pub struct QueryRoot(
    AlbumQuery,
    AlbumAdminQuery,
    ImageQuery,
    TaskQuery,
    NodeQuery,
    TagQuery,
    StatsQuery,
    IntegrityQuery,
);
#[derive(MergedObject, Default)]
pub struct MutationRoot(AlbumMutation, TaskMutation, TagMutation, IntegrityMutation);
#[derive(MergedSubscription, Default)]
pub struct SubscriptionRoot(TaskSubscription);

pub fn create_schema(
    pool: ArcPgPool,
    states: ArcStates,
    paths: ArcStoragePaths,
    cache: CacheClient,
) -> GallerySchema {
    // DataLoaders are NOT attached here: a schema-level loader would cache
    // across requests, and mutations would leave stale entries behind (reads
    // after an update kept returning old rows). The HTTP handler attaches a
    // fresh loader set to every request via `attach_request_loaders`.
    Schema::build(
        QueryRoot::default(),
        MutationRoot::default(),
        SubscriptionRoot::default(),
    )
    .data(pool)
    .data(states)
    .data(paths)
    .data(cache)
    .finish()
}

/// Attach a fresh set of DataLoaders to one request.
///
/// Batching still happens within the request; caching never outlives it, so
/// mutations are immediately visible to subsequent queries.
pub fn attach_request_loaders(pool: &ArcPgPool, request: Request) -> Request {
    request
        .data(DataLoader::with_cache(
            AlbumLoader { pool: pool.clone() },
            TokioSpawner::current(),
            TokioTimer::default(),
            LruCache::new(1000),
        ))
        .data(DataLoader::with_cache(
            ImageLoader { pool: pool.clone() },
            TokioSpawner::current(),
            TokioTimer::default(),
            LruCache::new(1000),
        ))
        .data(DataLoader::with_cache(
            TagLoader { pool: pool.clone() },
            TokioSpawner::current(),
            TokioTimer::default(),
            LruCache::new(1000),
        ))
        .data(DataLoader::with_cache(
            AlbumsForTagLoader { pool: pool.clone() },
            TokioSpawner::current(),
            TokioTimer::default(),
            LruCache::new(1000),
        ))
        .data(DataLoader::with_cache(
            TagsForAlbumLoader { pool: pool.clone() },
            TokioSpawner::current(),
            TokioTimer::default(),
            LruCache::new(1000),
        ))
}
