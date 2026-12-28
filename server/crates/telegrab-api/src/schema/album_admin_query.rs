//! Admin album list query (offset pagination, no keyword required).

use crate::schema::album_query::AlbumSearchResult;
use crate::schema::cache_models::CachedAlbumSearchResult;
use crate::schema::{ArcPgPool, RelayTy, from_global_id};
use async_graphql::{Context, ID, Object};
use telegrab_fx::cache::CacheClient;
use telegrab_model::SortOrder;
use telegrab_model::dto::album::{AlbumFilter, AlbumSortBy};

#[derive(Default)]
pub struct AlbumAdminQuery;

#[Object]
impl AlbumAdminQuery {
    /// List all albums with offset-based pagination (admin view, no keyword).
    #[allow(clippy::too_many_arguments)]
    async fn album_list(
        &self,
        ctx: &Context<'_>,
        #[graphql(default = 1, desc = "Page number (1-based, default: 1)")] page: i32,
        #[graphql(default = 20, desc = "Items per page (default: 20, max: 100)")] page_size: i32,
        #[graphql(desc = "Filter by exact status (0=imported, 1=processing, 2=complete)")]
        status: Option<i16>,
        #[graphql(desc = "Restrict to albums tagged with ALL of these tag global ids")]
        tag_ids: Option<Vec<ID>>,
        #[graphql(desc = "Sort field (defaults to id)")] sort_by: Option<AlbumSortBy>,
        #[graphql(desc = "Sort order (defaults to desc)")] order: Option<SortOrder>,
    ) -> async_graphql::Result<AlbumSearchResult> {
        let pool = ctx.data::<ArcPgPool>()?;

        let tag_ids: Option<Vec<i32>> = match tag_ids {
            Some(ids) if !ids.is_empty() => {
                let mut decoded = Vec::with_capacity(ids.len());
                for id in ids {
                    let (ty, raw) = from_global_id(id.0.as_str())?;
                    if ty != RelayTy::Tag {
                        return Err(async_graphql::Error::new(
                            "tagIds entries must be Tag global ids",
                        ));
                    }
                    decoded.push(raw as i32);
                }
                Some(decoded)
            }
            _ => None,
        };

        let filter = AlbumFilter {
            status,
            tag_ids,
            ..Default::default()
        };
        let sort = telegrab_flows::album_flow::resolve_sort(
            sort_by.unwrap_or(AlbumSortBy::Id),
            order.unwrap_or(SortOrder::Desc),
        );
        let window = telegrab_domain::pagination::normalize_pagination(page, page_size);

        let page_size_out = window.limit as i32;
        let page_out = ((window.offset / window.limit) + 1) as i32;
        let cache = ctx.data::<CacheClient>()?;
        let cache_key = format!(
            "admin_list:{page}:{page_size}:{status:?}:{:?}:{sort_by:?}:{order:?}",
            filter.tag_ids
        );
        if let Some(cached) = cache
            .get_versioned_json::<CachedAlbumSearchResult>("albums", &cache_key)
            .await
        {
            return Ok(cached.into_result());
        }

        let total = telegrab_fx::db::album::count_albums_filtered(pool, &filter).await? as i32;
        let albums = telegrab_fx::db::album::find_albums_filtered(
            pool,
            &filter,
            &sort,
            window.limit,
            window.offset,
        )
        .await?;

        let total_pages = if total == 0 {
            0
        } else {
            (total + page_size_out - 1) / page_size_out
        };
        let cached = CachedAlbumSearchResult {
            albums,
            total,
            page: page_out,
            page_size: page_size_out,
            total_pages,
        };
        cache
            .set_versioned_json("albums", &cache_key, &cached, Some(60))
            .await;
        Ok(cached.into_result())
    }
}
