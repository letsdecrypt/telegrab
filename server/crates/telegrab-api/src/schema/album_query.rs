use crate::schema::cache_models::CachedAlbumSearchResult;
use crate::schema::image_query::Image;
use crate::schema::image_query::{ImagesConnectionName, ImagesEdgeName};
use crate::schema::tag_query::Tag;
use crate::schema::{
    ArcPgPool, ConnectionFields, RelayTy, from_global_id, offset_to_cursor, process_pagination,
    to_global_id,
};
use async_graphql::connection::{Connection, ConnectionNameType, Edge, EdgeNameType, EmptyFields};
use async_graphql::dataloader::{DataLoader, Loader, LruCache};
use async_graphql::{ComplexObject, Context, ID, Object, OutputType, SimpleObject, connection};
use std::collections::HashMap;
use std::sync::Arc;
use telegrab_fx::cache::CacheClient;
use telegrab_model::Direction;
use telegrab_model::SortOrder;
use telegrab_model::dto::album::{AlbumSortBy, AlbumStatus};
use telegrab_model::dto::pagination::CursorBasedPaginationResponse;
use telegrab_model::entity::album::Album as AlbumRow;
use time::OffsetDateTime;

/// DataLoader for batch loading albums by their IDs
pub struct AlbumLoader {
    pub pool: ArcPgPool,
}

impl Loader<i32> for AlbumLoader {
    type Value = Album;
    type Error = Arc<sqlx::Error>;

    async fn load(&self, keys: &[i32]) -> Result<HashMap<i32, Self::Value>, Self::Error> {
        let docs_result = telegrab_flows::album_flow::get_albums_by_ids(&self.pool, keys).await;
        match docs_result {
            Ok(docs) => {
                let albums: Vec<Album> = docs.into_iter().map(|album| album.into()).collect();
                let albums_map: HashMap<i32, Album> = albums
                    .into_iter()
                    .map(|album| (album.album_id, album))
                    .collect();
                Ok(albums_map)
            }
            Err(e) => Err(Arc::new(e)),
        }
    }
}

/// DataLoader for batch loading tags for albums
pub struct TagsForAlbumLoader {
    pub pool: ArcPgPool,
}

impl Loader<i32> for TagsForAlbumLoader {
    type Value = Vec<Tag>;
    type Error = Arc<sqlx::Error>;

    async fn load(&self, keys: &[i32]) -> Result<HashMap<i32, Self::Value>, Self::Error> {
        let tags_map = telegrab_flows::tag_flow::get_tags_for_albums(&self.pool, keys)
            .await
            .map_err(Arc::new)?;
        let results: HashMap<i32, Vec<Tag>> = tags_map
            .into_iter()
            .map(|(album_id, tags)| {
                let tag_gqls: Vec<Tag> = tags.into_iter().map(|t| t.into()).collect();
                (album_id, tag_gqls)
            })
            .collect();
        Ok(results)
    }
}

/// Paginated search result for albums
#[derive(Debug, Clone, SimpleObject)]
pub struct AlbumSearchResult {
    /// List of albums on the current page
    pub albums: Vec<Album>,
    /// Total number of matching records
    pub total: i32,
    /// Current page number (1-based)
    pub page: i32,
    /// Number of items per page
    pub page_size: i32,
    /// Total number of pages
    pub total_pages: i32,
}

/// An album containing images
#[derive(Debug, Clone, SimpleObject)]
#[graphql(complex)]
pub struct Album {
    /// Internal database ID
    #[graphql(name = "docId")]
    pub album_id: i32,
    /// Global unique ID (Relay-style)
    pub id: String,
    /// Album title
    pub title: Option<String>,
    /// Page title (often the original filename or source title)
    pub page_title: Option<String>,
    /// Publication or creation date
    pub page_date: Option<OffsetDateTime>,
    /// Album status (raw integer, 0=imported, 1=processing, 2=complete)
    pub status: i16,
    /// Semantic album status enum (compatibility window; prefer this)
    pub album_status: AlbumStatus,
    /// Number of images in the album
    pub count: usize,
    /// URL to the album source or cover
    pub url: String,
    // ---- ComicInfo metadata (additive read-side companions of UpdateAlbumInput) ----
    /// Series name
    pub series: Option<String>,
    /// Issue number
    pub number: Option<String>,
    /// Issue count (ComicInfo `Count` value)
    pub issue_count: Option<String>,
    /// Volume number
    pub volume: Option<String>,
    /// Summary description
    pub summary: Option<String>,
    /// Notes
    pub notes: Option<String>,
    /// Publication year
    pub year: Option<i32>,
    /// Publication month
    pub month: Option<i32>,
    /// Publication day
    pub day: Option<i32>,
    /// Writer credit
    pub writer: Option<String>,
    /// Penciller credit
    pub penciller: Option<String>,
    /// Inker credit
    pub inker: Option<String>,
    /// Colorist credit
    pub colorist: Option<String>,
    /// Letterer credit
    pub letterer: Option<String>,
    /// Cover artist credit
    pub cover_artist: Option<String>,
    /// Editor credit
    pub editor: Option<String>,
    /// Publisher name
    pub publisher: Option<String>,
    /// Imprint name
    pub imprint: Option<String>,
    /// Genre classification
    pub genre: Option<String>,
    /// ComicInfo tags string (distinct from the relational `tags`)
    pub metadata_tags: Option<String>,
    /// Web URL
    pub web: Option<String>,
    /// Language code
    pub language: Option<String>,
    /// Format (e.g., Comic, Manga)
    pub format: Option<String>,
    /// Whether the album is black and white
    pub black_and_white: Option<bool>,
    /// Characters featured
    pub characters: Option<String>,
    /// Teams featured
    pub teams: Option<String>,
    /// Locations featured
    pub locations: Option<String>,
    /// Scan information
    pub scan_information: Option<String>,
    /// Story arc name
    pub story_arc: Option<String>,
    /// Series group name
    pub series_group: Option<String>,
    /// Age rating
    pub age_rating: Option<String>,
    /// Community rating
    pub community_rating: Option<String>,
    /// Critical rating
    pub critical_rating: Option<String>,
}

impl From<AlbumRow> for Album {
    fn from(value: AlbumRow) -> Self {
        Self {
            album_id: value.id,
            id: to_global_id(RelayTy::Album, value.id as usize),
            title: value.title,
            page_title: value.page_title,
            page_date: value.page_date,
            status: value.status,
            album_status: AlbumStatus::from_raw(value.status),
            count: value.page_count.map(|s| s as usize).unwrap_or(0),
            url: value.url,
            series: value.series,
            number: value.number,
            issue_count: value.count,
            volume: value.volume,
            summary: value.summary,
            notes: value.notes,
            year: value.year,
            month: value.month,
            day: value.day,
            writer: value.writer,
            penciller: value.penciller,
            inker: value.inker,
            colorist: value.colorist,
            letterer: value.letterer,
            cover_artist: value.cover_artist,
            editor: value.editor,
            publisher: value.publisher,
            imprint: value.imprint,
            genre: value.genre,
            metadata_tags: value.tags,
            web: value.web,
            language: value.language,
            format: value.format,
            black_and_white: value.black_and_white,
            characters: value.characters,
            teams: value.teams,
            locations: value.locations,
            scan_information: value.scan_information,
            story_arc: value.story_arc,
            series_group: value.series_group,
            age_rating: value.age_rating,
            community_rating: value.community_rating,
            critical_rating: value.critical_rating,
        }
    }
}

#[ComplexObject]
impl Album {
    /// Tags associated with this album
    async fn tags(&self, ctx: &Context<'_>) -> async_graphql::Result<Vec<Tag>> {
        let loader = ctx.data::<DataLoader<TagsForAlbumLoader, LruCache>>()?;
        let tags = loader
            .load_one(self.album_id)
            .await
            .map_err(|e| async_graphql::Error::new(format!("{}", e)))?
            .unwrap_or_default();
        Ok(tags)
    }

    /// Images in this album with cursor-based pagination
    async fn images(
        &self,
        ctx: &Context<'_>,
        #[graphql(desc = "Cursor to fetch items after (forward pagination)")] after: Option<String>,
        #[graphql(desc = "Cursor to fetch items before (backward pagination)")] before: Option<
            String,
        >,
        #[graphql(desc = "Number of items to fetch from the start (forward pagination)")]
        first: Option<i32>,
        #[graphql(desc = "Number of items to fetch from the end (backward pagination)")]
        last: Option<i32>,
    ) -> async_graphql::Result<
        Connection<
            String,
            Image,
            ConnectionFields,
            EmptyFields,
            ImagesConnectionName,
            ImagesEdgeName,
        >,
    > {
        let pool = ctx.data::<ArcPgPool>()?;
        connection::query(
            after,
            before,
            first,
            last,
            |after, before, first, last| async move {
                let pagination = process_pagination(after, before, first, last)
                    .map_err(|e| async_graphql::Error::new(e.message.to_string()))?;
                let paged_pics = telegrab_flows::download_flow::get_cursor_based_pagination_pics(
                    pool,
                    pagination,
                    self.album_id,
                )
                .await
                .map_err(|e| async_graphql::Error::new(format!("{}", e)))?;
                let images: Vec<Image> = paged_pics
                    .data
                    .into_iter()
                    .map(|album| album.into())
                    .collect();
                let mut connection = Connection::with_additional_fields(
                    paged_pics.has_prev,
                    paged_pics.has_next,
                    ConnectionFields {
                        total_count: paged_pics.total as usize,
                    },
                );
                connection.edges.extend(images.into_iter().map(|n| {
                    Edge::with_additional_fields(
                        offset_to_cursor(n.pic_id as usize),
                        n,
                        EmptyFields,
                    )
                }));
                Ok::<_, async_graphql::Error>(connection)
            },
        )
        .await
    }
}

/// Connection name type for albums (Relay pagination)
pub struct AlbumsConnectionName;

impl ConnectionNameType for AlbumsConnectionName {
    fn type_name<T: OutputType>() -> String {
        "AlbumsConnection".to_string()
    }
}

/// Edge name type for albums (Relay pagination)
pub struct AlbumsEdgeName;

impl EdgeNameType for AlbumsEdgeName {
    fn type_name<T: OutputType>() -> String {
        "AlbumsEdge".to_string()
    }
}

/// Root query for album-related operations
#[derive(Default)]
pub struct AlbumQuery;

#[Object]
impl AlbumQuery {
    /// Get a random album, optionally excluding specific album ids
    async fn random_album(
        &self,
        ctx: &Context<'_>,
        #[graphql(desc = "Global ids to exclude from the pick")] exclude_ids: Option<Vec<String>>,
    ) -> async_graphql::Result<Album> {
        let pool = ctx.data::<ArcPgPool>()?;
        let mut excluded = Vec::new();
        for raw in exclude_ids.unwrap_or_default() {
            // Lenient: skip malformed ids instead of failing the whole query
            if let Ok((_, id)) = from_global_id(&raw) {
                excluded.push(id as i32);
            }
        }
        let album = telegrab_flows::album_flow::get_random_album_excluding(pool, &excluded).await?;
        let album = album.into();
        Ok(album)
    }

    /// Get a single album by its global ID
    async fn album(
        &self,
        ctx: &Context<'_>,
        #[graphql(desc = "Global ID of the album")] id: ID,
    ) -> async_graphql::Result<Album> {
        let (_, id) = from_global_id(id.0.as_str())?;
        let id = id as i32;
        let cache = ctx.data::<CacheClient>()?;
        let cache_key = format!("album:{id}");
        if let Some(row) = cache
            .get_versioned_json::<AlbumRow>("albums", &cache_key)
            .await
        {
            return Ok(row.into());
        }
        let pool = ctx.data::<ArcPgPool>()?;
        let row = telegrab_flows::album_flow::get_album_by_id(pool, id)
            .await
            .map_err(|e| async_graphql::Error::new(format!("{}", e)))?;
        cache
            .set_versioned_json("albums", &cache_key, &row, Some(300))
            .await;
        Ok(row.into())
    }

    /// List all albums with cursor-based pagination.
    ///
    /// Without any filter/sort argument the legacy id-seek cursor path is used;
    /// once a filter or `sortBy` is provided the listing switches to
    /// offset-based pagination over the filtered, ordered result set (cursor
    /// values are row offsets of that result set).
    #[allow(clippy::too_many_arguments)]
    async fn albums(
        &self,
        ctx: &Context<'_>,
        #[graphql(desc = "Cursor to fetch items after (forward pagination)")] after: Option<String>,
        #[graphql(desc = "Cursor to fetch items before (backward pagination)")] before: Option<
            String,
        >,
        #[graphql(desc = "Number of items to fetch from the start (forward pagination)")]
        first: Option<i32>,
        #[graphql(desc = "Number of items to fetch from the end (backward pagination)")]
        last: Option<i32>,
        #[graphql(desc = "Sort order (ascending or descending)")] order: Option<SortOrder>,
        #[graphql(desc = "Filter by title (partial match)")] title: Option<String>,
        #[graphql(desc = "Filter by exact status (0=imported, 1=processing, 2=complete)")]
        status: Option<i16>,
        #[graphql(
            desc = "Filter to albums tagged with ALL of these tag ids (global ids)"
        )]
        tag_ids: Option<Vec<ID>>,
        #[graphql(desc = "Inclusive lower bound on publication date")] date_from: Option<
            OffsetDateTime,
        >,
        #[graphql(desc = "Inclusive upper bound on publication date")] date_to: Option<
            OffsetDateTime,
        >,
        #[graphql(desc = "Inclusive lower bound on image count")] min_count: Option<i32>,
        #[graphql(desc = "Inclusive upper bound on image count")] max_count: Option<i32>,
        #[graphql(desc = "Sort field (defaults to id)")] sort_by: Option<AlbumSortBy>,
    ) -> async_graphql::Result<
        Connection<
            String,
            Album,
            ConnectionFields,
            EmptyFields,
            AlbumsConnectionName,
            AlbumsEdgeName,
        >,
    > {
        let pool = ctx.data::<ArcPgPool>()?;

        let filter = telegrab_model::dto::album::AlbumFilter {
            status,
            tag_ids: match tag_ids {
                Some(ids) => {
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
                None => None,
            },
            date_from,
            date_to,
            min_count,
            max_count,
        };
        let sort_by = sort_by.unwrap_or(AlbumSortBy::Id);
        let legacy_path = filter.is_empty() && sort_by == AlbumSortBy::Id;

        connection::query(
            after,
            before,
            first,
            last,
            |after, before, first, last| async move {
                let pagination = process_pagination(after, before, first, last)
                    .map_err(|e| async_graphql::Error::new(e.message.to_string()))?;

                let (paged_docs, edge_offset) = if legacy_path {
                    (
                        telegrab_flows::album_flow::get_cursor_based_pagination_albums(
                            pool,
                            pagination,
                            order.unwrap_or(SortOrder::Asc),
                            title,
                        )
                        .await
                        .map_err(|e| async_graphql::Error::new(format!("{}", e)))?,
                        None,
                    )
                } else {
                    let total = telegrab_flows::album_flow::count_albums_filtered(pool, &filter)
                        .await
                        .map_err(|e| async_graphql::Error::new(format!("{}", e)))?
                        as usize;
                    let limit = pagination.limit as i64;
                    let cursor = pagination.cursor.map(|c| c as i64);
                    let (offset, want, has_prev, has_next) = match pagination.direction {
                        Direction::Forward => {
                            let start = cursor.map(|c| c + 1).unwrap_or(0);
                            (start, limit + 1, start > 0, false)
                        }
                        Direction::Backward => {
                            let end = cursor.unwrap_or(total as i64);
                            let start = (end - limit).max(0);
                            (
                                start,
                                end - start,
                                start > 0,
                                cursor.is_some() && (end as usize) < total,
                            )
                        }
                    };
                    let mut docs = telegrab_flows::album_flow::list_albums_filtered(
                        pool,
                        &filter,
                        sort_by,
                        order.unwrap_or(SortOrder::Asc),
                        want,
                        offset,
                    )
                    .await
                    .map_err(|e| async_graphql::Error::new(format!("{}", e)))?;
                    let mut has_next = has_next;
                    if pagination.direction == Direction::Forward {
                        has_next = docs.len() > pagination.limit;
                        docs.truncate(pagination.limit);
                    }
                    (
                        CursorBasedPaginationResponse {
                            data: docs,
                            total: total as u64,
                            has_next,
                            has_prev,
                        },
                        Some(offset),
                    )
                };

                let albums: Vec<Album> = paged_docs
                    .data
                    .into_iter()
                    .map(|album| album.into())
                    .collect();
                let mut connection = Connection::with_additional_fields(
                    paged_docs.has_prev,
                    paged_docs.has_next,
                    ConnectionFields {
                        total_count: paged_docs.total as usize,
                    },
                );
                connection
                    .edges
                    .extend(albums.into_iter().enumerate().map(|(idx, n)| {
                        let cursor = match edge_offset {
                            Some(base) => offset_to_cursor(base as usize + idx),
                            None => offset_to_cursor(n.album_id as usize),
                        };
                        Edge::with_additional_fields(cursor, n, EmptyFields)
                    }));
                Ok::<_, async_graphql::Error>(connection)
            },
        )
        .await
    }

    /// Search albums by keyword with offset-based pagination
    async fn album_search(
        &self,
        ctx: &Context<'_>,
        #[graphql(desc = "Search keyword (empty or null returns empty result)")] keyword: Option<
            String,
        >,
        #[graphql(default = 1, desc = "Page number (1-based, default: 1)")] page: i32,
        #[graphql(default = 10, desc = "Items per page (default: 10, max: 100)")] page_size: i32,
        #[graphql(desc = "Restrict to albums tagged with ALL of these tag global ids")]
        tag_ids: Option<Vec<ID>>,
    ) -> async_graphql::Result<AlbumSearchResult> {
        let pool = ctx.data::<ArcPgPool>()?;

        // Validate parameters
        let page = if page < 1 { 1 } else { page };
        let page_size = if page_size < 1 {
            10
        } else if page_size > 100 {
            100
        } else {
            page_size
        };

        // Decode tag global ids into raw ids
        let tag_ids: Option<Vec<i32>> = match tag_ids {
            Some(ids) => {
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
                if decoded.is_empty() {
                    None
                } else {
                    Some(decoded)
                }
            }
            None => None,
        };

        // Return empty result if no keyword provided
        match keyword {
            None => Ok(AlbumSearchResult {
                albums: Vec::new(),
                total: 0,
                page,
                page_size,
                total_pages: 0,
            }),
            Some(kw) => {
                if kw.is_empty() {
                    return Ok(AlbumSearchResult {
                        albums: Vec::new(),
                        total: 0,
                        page,
                        page_size,
                        total_pages: 0,
                    });
                }

                let cache = ctx.data::<CacheClient>()?;
                let cache_key = format!("search:{kw}:{page}:{page_size}:{tag_ids:?}");
                if let Some(cached) = cache
                    .get_versioned_json::<CachedAlbumSearchResult>("albums", &cache_key)
                    .await
                {
                    return Ok(cached.into_result());
                }

                let offset = (page - 1) * page_size;
                let (docs, total) = if let Some(tags) = tag_ids {
                    (
                        telegrab_flows::album_flow::search_albums_by_keyword_tagged(
                            pool, &kw, &tags, page_size, offset,
                        )
                        .await
                        .map_err(|e| async_graphql::Error::new(format!("{}", e)))?,
                        telegrab_flows::album_flow::count_albums_by_keyword_tagged(
                            pool, &kw, &tags,
                        )
                        .await
                        .map_err(|e| async_graphql::Error::new(format!("{}", e)))?,
                    )
                } else {
                    (
                        telegrab_flows::album_flow::search_albums_by_keyword(
                            pool, &kw, page_size, offset,
                        )
                        .await
                        .map_err(|e| async_graphql::Error::new(format!("{}", e)))?,
                        telegrab_flows::album_flow::count_albums_by_keyword(pool, &kw)
                            .await
                            .map_err(|e| async_graphql::Error::new(format!("{}", e)))?,
                    )
                };

                let total = total as i32;
                let total_pages = (total + page_size - 1) / page_size;
                let cached = CachedAlbumSearchResult {
                    albums: docs,
                    total,
                    page,
                    page_size,
                    total_pages,
                };
                cache
                    .set_versioned_json("albums", &cache_key, &cached, Some(60))
                    .await;
                Ok(cached.into_result())
            }
        }
    }
}
