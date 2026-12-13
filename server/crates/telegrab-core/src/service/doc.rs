use crate::service::helper::build_cursor_pagination;
use sqlx_postgres::PgPool;
use telegrab_db as repository;
use telegrab_model::dto::doc::{AlbumFilter, AlbumSortBy, CreateDocReq, UpdateDocReq};
use telegrab_model::dto::pagination::{CursorBasedPaginationResponse, PaginationResponse};
use telegrab_model::dto::pagination::{PaginationQuery, RefineSortOrder};
use telegrab_model::entity::doc::{Doc, TelegraphPost};
use telegrab_model::{Direction, PaginationArgs, SortOrder};
use time::OffsetDateTime;

#[derive(Debug, Clone, Copy)]
enum DocSortColumn {
    Id,
    Url,
    PageTitle,
    Title,
    Status,
    PageCount,
    CreatedAt,
    UpdatedAt,
}

impl DocSortColumn {
    fn column_name(&self) -> &'static str {
        match self {
            Self::Id => "doc.id",
            Self::Url => "doc.url",
            Self::PageTitle => "doc.page_title",
            Self::Title => "doc.title",
            Self::Status => "doc.status",
            Self::PageCount => "doc.page_count",
            Self::CreatedAt => "doc.created_at",
            Self::UpdatedAt => "doc.updated_at",
        }
    }

    fn from_str(s: &str) -> Option<Self> {
        match s.to_lowercase().replace('_', "") {
            s if s == "id" => Some(Self::Id),
            s if s == "url" => Some(Self::Url),
            s if s == "pagetitle" => Some(Self::PageTitle),
            s if s == "title" => Some(Self::Title),
            s if s == "status" => Some(Self::Status),
            s if s == "pagecount" => Some(Self::PageCount),
            s if s == "createdat" => Some(Self::CreatedAt),
            s if s == "updatedat" => Some(Self::UpdatedAt),
            _ => None,
        }
    }
}

/// Create a doc from a URL, idempotently: if the URL already exists the
/// existing doc is returned with `duplicated = true`. Re-adding an album
/// never produces a second record.
pub async fn create_doc(pool: &PgPool, req: CreateDocReq) -> Result<(Doc, bool), sqlx::Error> {
    if let Some(doc) = repository::doc::find_by_url(pool, &req.url).await? {
        tracing::info!(doc.id, "album url already imported, returning existing doc");
        return Ok((doc, true));
    }
    match repository::doc::create(pool, &req.url).await {
        Ok(doc) => Ok((doc, false)),
        // concurrent insert race: unique(url) violated — fall back to fetch
        Err(sqlx::Error::Database(db_err)) if db_err.is_unique_violation() => {
            let doc = repository::doc::find_by_url(pool, &req.url)
                .await?
                .ok_or(sqlx::Error::RowNotFound)?;
            Ok((doc, true))
        }
        Err(e) => Err(e),
    }
}

pub async fn get_doc_by_id(pool: &PgPool, id: i32) -> Result<Doc, sqlx::Error> {
    repository::doc::find_by_id(pool, id).await
}

pub async fn get_random_doc(pool: &PgPool) -> Result<Doc, sqlx::Error> {
    repository::doc::find_random(pool).await
}

pub async fn get_random_doc_excluding(
    pool: &PgPool,
    exclude_ids: &[i32],
) -> Result<Doc, sqlx::Error> {
    repository::doc::find_random_excluding(pool, exclude_ids).await
}

pub async fn get_docs_by_ids(pool: &PgPool, ids: &[i32]) -> Result<Vec<Doc>, sqlx::Error> {
    repository::doc::find_by_ids(pool, ids).await
}

pub async fn get_docs(
    pool: &PgPool,
    query: &PaginationQuery,
) -> Result<PaginationResponse<Doc>, sqlx::Error> {
    let sort_clause = if let Some(sort) = &query.sort {
        let order = match &query.order {
            Some(RefineSortOrder::Asc) => "ASC",
            Some(RefineSortOrder::Desc) => "DESC",
            None => "DESC",
        };
        match DocSortColumn::from_str(sort) {
            Some(col) => format!(" ORDER BY {} {}", col.column_name(), order),
            None => {
                tracing::warn!("Invalid sort parameter ignored: {}", sort);
                " ORDER BY doc.id DESC".to_string()
            }
        }
    } else {
        " ORDER BY doc.id DESC".to_string()
    };

    let pagination_clause = format!(" LIMIT {} OFFSET {}", query.limit(), query.offset());

    let total = repository::doc::count(pool).await?;
    let docs = repository::doc::find_page(pool, &sort_clause, &pagination_clause).await?;

    Ok(PaginationResponse {
        data: docs,
        total: total as u64,
    })
}

pub async fn get_parsed_docs(
    pool: &PgPool,
) -> Result<Vec<telegrab_model::entity::doc::ShimDoc>, sqlx::Error> {
    repository::doc::find_parsed(pool).await
}

pub async fn get_unparsed_docs(pool: &PgPool) -> Result<Vec<Doc>, sqlx::Error> {
    repository::doc::find_unparsed(pool).await
}

pub async fn delete_doc_by_id(pool: &PgPool, id: i32) -> Result<u64, sqlx::Error> {
    repository::doc::delete_by_id(pool, id).await
}

pub async fn update_doc(pool: &PgPool, id: i32, req: UpdateDocReq) -> Result<Doc, sqlx::Error> {
    repository::doc::update(pool, id, req).await
}

pub async fn update_parsed_doc(
    pool: &PgPool,
    id: i32,
    p: TelegraphPost,
) -> Result<Doc, sqlx::Error> {
    let parsed_date = p.date.as_deref().and_then(|date_str| {
        OffsetDateTime::parse(
            date_str,
            &time::format_description::well_known::Iso8601::DEFAULT,
        )
        .ok()
    });
    let urls: Vec<&str> = p.image_urls.iter().map(|s| s.as_str()).collect();
    let seqs: Vec<i32> = (0..p.image_urls.len() as i32).collect();

    repository::doc::update_parsed(
        pool,
        id,
        p.title,
        parsed_date,
        p.image_urls.len() as i16,
        p.url,
        &urls,
        &seqs,
    )
    .await
}

pub async fn update_doc_status(pool: &PgPool, id: i32, status: i16) -> Result<u64, sqlx::Error> {
    repository::doc::update_status(pool, id, status).await
}

/// All docs ordered by id (integrity scans; personal-scale libraries)
pub async fn get_all_docs(pool: &PgPool) -> Result<Vec<Doc>, sqlx::Error> {
    repository::doc::find_page(pool, " ORDER BY doc.id", "").await
}

pub async fn get_cursor_based_pagination_docs(
    pool: &PgPool,
    pagination_args: PaginationArgs,
    sort_order: SortOrder,
    _title: Option<String>,
) -> Result<CursorBasedPaginationResponse<Doc>, sqlx::Error> {
    let total = repository::doc::count(pool).await?;
    let PaginationArgs {
        limit,
        cursor,
        direction,
    } = pagination_args;

    let order_by = match (sort_order, direction) {
        (SortOrder::Asc, Direction::Forward) => "ORDER BY doc.id ASC",
        (SortOrder::Asc, Direction::Backward) => "ORDER BY doc.id DESC",
        (SortOrder::Desc, Direction::Forward) => "ORDER BY doc.id DESC",
        (SortOrder::Desc, Direction::Backward) => "ORDER BY doc.id ASC",
    };

    let docs = if let Some(cursor) = cursor {
        let where_op = match (sort_order, direction) {
            (SortOrder::Asc, Direction::Forward) => " > ",
            (SortOrder::Asc, Direction::Backward) => " < ",
            (SortOrder::Desc, Direction::Forward) => " < ",
            (SortOrder::Desc, Direction::Backward) => " > ",
        };
        repository::doc::find_cursor_with_cursor(pool, where_op, cursor, limit as i64 + 1, order_by)
            .await?
    } else {
        repository::doc::find_cursor_no_cursor(pool, limit as i64 + 1, order_by).await?
    };

    let paged = build_cursor_pagination(docs, total as u64, limit, direction, cursor.is_some());
    Ok(paged)
}

pub async fn search_docs_by_keyword(
    pool: &PgPool,
    keyword: &str,
    limit: i32,
    offset: i32,
) -> Result<Vec<Doc>, sqlx::Error> {
    let pattern = format!("%{}%", keyword);
    repository::doc::search_by_keyword(pool, &pattern, limit, offset).await
}

pub async fn count_docs_by_keyword(pool: &PgPool, keyword: &str) -> Result<i64, sqlx::Error> {
    let pattern = format!("%{}%", keyword);
    repository::doc::count_by_keyword(pool, &pattern).await
}

/// Keyword search restricted to albums carrying ALL of the given tag ids
pub async fn search_docs_by_keyword_tagged(
    pool: &PgPool,
    keyword: &str,
    tag_ids: &[i32],
    limit: i32,
    offset: i32,
) -> Result<Vec<Doc>, sqlx::Error> {
    let pattern = format!("%{}%", keyword);
    repository::doc::search_by_keyword_tagged(pool, &pattern, tag_ids, limit, offset).await
}

pub async fn count_docs_by_keyword_tagged(
    pool: &PgPool,
    keyword: &str,
    tag_ids: &[i32],
) -> Result<i64, sqlx::Error> {
    let pattern = format!("%{}%", keyword);
    repository::doc::count_by_keyword_tagged(pool, &pattern, tag_ids).await
}

/// Build the ORDER BY clause for filtered album listings. The output is a
/// constant SQL fragment (never user input); the sort key is appended with the
/// stable `doc.id` tiebreaker so offset pagination stays deterministic.
pub fn album_order_clause(sort_by: AlbumSortBy, sort_order: SortOrder) -> String {
    let dir = match sort_order {
        SortOrder::Asc => "ASC",
        SortOrder::Desc => "DESC",
    };
    match sort_by {
        AlbumSortBy::Id => format!("doc.id {}", dir),
        AlbumSortBy::Title => format!("doc.title {}, doc.id {}", dir, dir),
        AlbumSortBy::PageDate => format!("doc.page_date {}, doc.id {}", dir, dir),
        AlbumSortBy::PageCount => format!("doc.page_count {}, doc.id {}", dir, dir),
    }
}

/// Count docs matching the filter
pub async fn count_docs_filtered(pool: &PgPool, filter: &AlbumFilter) -> Result<i64, sqlx::Error> {
    repository::doc::count_docs_filtered(pool, filter).await
}

/// List docs matching the filter with LIMIT/OFFSET pagination
pub async fn list_docs_filtered(
    pool: &PgPool,
    filter: &AlbumFilter,
    sort_by: AlbumSortBy,
    sort_order: SortOrder,
    limit: i64,
    offset: i64,
) -> Result<Vec<Doc>, sqlx::Error> {
    let order_by = album_order_clause(sort_by, sort_order);
    repository::doc::find_docs_filtered(pool, filter, &order_by, limit, offset).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::macros::datetime;

    #[test]
    fn album_order_clause_is_stable_and_tiebroken() {
        assert_eq!(
            album_order_clause(AlbumSortBy::Id, SortOrder::Asc),
            "doc.id ASC"
        );
        assert_eq!(
            album_order_clause(AlbumSortBy::Title, SortOrder::Desc),
            "doc.title DESC, doc.id DESC"
        );
        assert_eq!(
            album_order_clause(AlbumSortBy::PageDate, SortOrder::Asc),
            "doc.page_date ASC, doc.id ASC"
        );
        assert_eq!(
            album_order_clause(AlbumSortBy::PageCount, SortOrder::Desc),
            "doc.page_count DESC, doc.id DESC"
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
