use crate::helper::build_cursor_pagination;
use sqlx_postgres::PgPool;
use telegrab_domain::pagination::{PageWindow, SortColumn, SortDirection, SortSpec};
use telegrab_fx::db as repository;
use telegrab_model::dto::album::{AlbumFilter, AlbumSortBy};
use telegrab_model::dto::pagination::{CursorBasedPaginationResponse, PaginationResponse};
use telegrab_model::dto::pagination::{PaginationQuery, RefineSortOrder};
use telegrab_model::entity::album::Album;
use telegrab_model::{Direction, PaginationArgs, SortOrder};

fn sort_column_from_str(s: &str) -> Option<SortColumn> {
    match s.to_lowercase().replace('_', "") {
        s if s == "id" => Some(SortColumn::Id),
        s if s == "url" => Some(SortColumn::Url),
        s if s == "pagetitle" => Some(SortColumn::PageTitle),
        s if s == "title" => Some(SortColumn::Title),
        s if s == "status" => Some(SortColumn::Status),
        s if s == "pagecount" => Some(SortColumn::PageCount),
        s if s == "pagedate" => Some(SortColumn::PageDate),
        s if s == "createdat" => Some(SortColumn::CreatedAt),
        s if s == "updatedat" => Some(SortColumn::UpdatedAt),
        _ => None,
    }
}

/// Map GraphQL album sort enum to the domain SortSpec.
pub fn resolve_sort(sort_by: AlbumSortBy, sort_order: SortOrder) -> SortSpec {
    let column = match sort_by {
        AlbumSortBy::Id => SortColumn::Id,
        AlbumSortBy::Title => SortColumn::Title,
        AlbumSortBy::PageDate => SortColumn::PageDate,
        AlbumSortBy::PageCount => SortColumn::PageCount,
    };
    let direction = match sort_order {
        SortOrder::Asc => SortDirection::Asc,
        SortOrder::Desc => SortDirection::Desc,
    };
    SortSpec { column, direction }
}

/// Read-only import decision for flow 1a.
#[derive(Debug, Clone)]
pub enum ImportDecision {
    Existing(Box<Album>),
    Create,
}

/// Look up an existing album by URL and return the import decision.
/// Does not write to the database.
pub async fn plan_import(pool: &PgPool, url: &str) -> Result<ImportDecision, sqlx::Error> {
    if let Some(album) = repository::album::find_album_by_url(pool, url).await? {
        tracing::info!(
            album.id,
            "album url already imported, returning existing album"
        );
        return Ok(ImportDecision::Existing(Box::new(album)));
    }
    Ok(ImportDecision::Create)
}

pub async fn get_album_by_id(pool: &PgPool, id: i32) -> Result<Album, sqlx::Error> {
    repository::album::find_album_by_id(pool, id).await
}

pub async fn get_random_album(pool: &PgPool) -> Result<Album, sqlx::Error> {
    repository::album::find_random(pool).await
}

pub async fn get_random_album_excluding(
    pool: &PgPool,
    exclude_ids: &[i32],
) -> Result<Album, sqlx::Error> {
    repository::album::find_random_excluding(pool, exclude_ids).await
}

pub async fn get_albums_by_ids(pool: &PgPool, ids: &[i32]) -> Result<Vec<Album>, sqlx::Error> {
    repository::album::find_albums_by_ids(pool, ids).await
}

pub async fn get_albums(
    pool: &PgPool,
    query: &PaginationQuery,
) -> Result<PaginationResponse<Album>, sqlx::Error> {
    let column = query
        .sort
        .as_deref()
        .and_then(sort_column_from_str)
        .unwrap_or_else(|| {
            if query.sort.is_some() {
                tracing::warn!("Invalid sort parameter ignored: {:?}", query.sort);
            }
            SortColumn::Id
        });
    let direction = match query.order {
        Some(RefineSortOrder::Asc) => SortDirection::Asc,
        Some(RefineSortOrder::Desc) => SortDirection::Desc,
        None => SortDirection::Desc,
    };
    let sort = SortSpec { column, direction };
    let window = PageWindow {
        limit: query.limit() as i64,
        offset: query.offset() as i64,
    };
    let filter = AlbumFilter::default();
    let total = repository::album::count_albums_filtered(pool, &filter).await?;
    let data =
        repository::album::find_albums_filtered(pool, &filter, &sort, window.limit, window.offset)
            .await?;

    Ok(PaginationResponse {
        data,
        total: total as u64,
    })
}

pub async fn get_parsed_albums(
    pool: &PgPool,
) -> Result<Vec<telegrab_model::entity::album::ShimAlbum>, sqlx::Error> {
    repository::album::find_parsed_albums(pool).await
}

pub async fn get_unparsed_albums(pool: &PgPool) -> Result<Vec<Album>, sqlx::Error> {
    repository::album::find_unparsed_albums(pool).await
}

/// All docs ordered by id (integrity scans; personal-scale libraries)
pub async fn get_all_albums(pool: &PgPool) -> Result<Vec<Album>, sqlx::Error> {
    repository::album::find_albums_paginated(pool, " ORDER BY album.id", "").await
}

pub async fn get_cursor_based_pagination_albums(
    pool: &PgPool,
    pagination_args: PaginationArgs,
    sort_order: SortOrder,
    _title: Option<String>,
) -> Result<CursorBasedPaginationResponse<Album>, sqlx::Error> {
    let total = repository::album::count_albums(pool).await?;
    let PaginationArgs {
        limit,
        cursor,
        direction,
    } = pagination_args;

    let order_by = match (sort_order, direction) {
        (SortOrder::Asc, Direction::Forward) => "ORDER BY album.id ASC",
        (SortOrder::Asc, Direction::Backward) => "ORDER BY album.id DESC",
        (SortOrder::Desc, Direction::Forward) => "ORDER BY album.id DESC",
        (SortOrder::Desc, Direction::Backward) => "ORDER BY album.id ASC",
    };

    let docs = if let Some(cursor) = cursor {
        let where_op = match (sort_order, direction) {
            (SortOrder::Asc, Direction::Forward) => " > ",
            (SortOrder::Asc, Direction::Backward) => " < ",
            (SortOrder::Desc, Direction::Forward) => " < ",
            (SortOrder::Desc, Direction::Backward) => " > ",
        };
        repository::album::find_by_cursor(pool, where_op, cursor, limit as i64 + 1, order_by)
            .await?
    } else {
        repository::album::find_first_page(pool, limit as i64 + 1, order_by).await?
    };

    let paged = build_cursor_pagination(docs, total as u64, limit, direction, cursor.is_some());
    Ok(paged)
}

pub async fn search_albums_by_keyword(
    pool: &PgPool,
    keyword: &str,
    limit: i32,
    offset: i32,
) -> Result<Vec<Album>, sqlx::Error> {
    let pattern = format!("%{}%", keyword);
    repository::album::search_albums_by_keyword(pool, &pattern, limit, offset).await
}

pub async fn count_albums_by_keyword(pool: &PgPool, keyword: &str) -> Result<i64, sqlx::Error> {
    let pattern = format!("%{}%", keyword);
    repository::album::count_albums_by_keyword(pool, &pattern).await
}

/// Keyword search restricted to albums carrying ALL of the given tag ids
pub async fn search_albums_by_keyword_tagged(
    pool: &PgPool,
    keyword: &str,
    tag_ids: &[i32],
    limit: i32,
    offset: i32,
) -> Result<Vec<Album>, sqlx::Error> {
    let pattern = format!("%{}%", keyword);
    repository::album::search_albums_by_keyword_tagged(pool, &pattern, tag_ids, limit, offset).await
}

pub async fn count_albums_by_keyword_tagged(
    pool: &PgPool,
    keyword: &str,
    tag_ids: &[i32],
) -> Result<i64, sqlx::Error> {
    let pattern = format!("%{}%", keyword);
    repository::album::count_albums_by_keyword_tagged(pool, &pattern, tag_ids).await
}

/// Build the ORDER BY clause for filtered album listings (diagnostic/tests).
/// Actual SQL is produced inside `telegrab_fx::db::album` from `SortSpec`.
pub fn album_order_clause(sort_by: AlbumSortBy, sort_order: SortOrder) -> String {
    let spec = resolve_sort(sort_by, sort_order);
    let dir = spec.sql_direction();
    if spec.column == SortColumn::Id {
        format!("album.id {}", dir)
    } else {
        format!("{} {}, album.id {}", spec.sql_column(), dir, dir)
    }
}

/// Count docs matching the filter
pub async fn count_albums_filtered(
    pool: &PgPool,
    filter: &AlbumFilter,
) -> Result<i64, sqlx::Error> {
    repository::album::count_albums_filtered(pool, filter).await
}

/// List docs matching the filter with LIMIT/OFFSET pagination
pub async fn list_albums_filtered(
    pool: &PgPool,
    filter: &AlbumFilter,
    sort_by: AlbumSortBy,
    sort_order: SortOrder,
    limit: i64,
    offset: i64,
) -> Result<Vec<Album>, sqlx::Error> {
    let sort = resolve_sort(sort_by, sort_order);
    repository::album::find_albums_filtered(pool, filter, &sort, limit, offset).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::macros::datetime;

    #[test]
    fn album_order_clause_is_stable_and_tiebroken() {
        assert_eq!(
            album_order_clause(AlbumSortBy::Id, SortOrder::Asc),
            "album.id ASC"
        );
        assert_eq!(
            album_order_clause(AlbumSortBy::Title, SortOrder::Desc),
            "album.title DESC, album.id DESC"
        );
        assert_eq!(
            album_order_clause(AlbumSortBy::PageDate, SortOrder::Asc),
            "album.page_date ASC, album.id ASC"
        );
        assert_eq!(
            album_order_clause(AlbumSortBy::PageCount, SortOrder::Desc),
            "album.page_count DESC, album.id DESC"
        );
    }

    #[test]
    fn album_filter_is_empty_detects_all_none() {
        let mut filter = AlbumFilter::default();
        assert!(filter.is_empty());
        filter.min_count = Some(3);
        assert!(!filter.is_empty());
    }

    #[test]
    fn album_filter_defaults_compile() {
        // datetime macro sanity check for the date range filter path
        let from = datetime!(2026-01-01 0:00 UTC);
        let filter = AlbumFilter {
            date_from: Some(from),
            ..Default::default()
        };
        assert!(!filter.is_empty());
    }
}
