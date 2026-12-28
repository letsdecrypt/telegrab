//! OPDS-related database queries.
//!
//! OPDS feeds only expose complete albums (`status >= 2`), including
//! archived albums (`status = 3`).

use sqlx::{QueryBuilder, query_scalar};
use sqlx_postgres::PgPool;
use std::collections::HashSet;
use telegrab_model::entity::album::Album;
use telegrab_model::entity::tag::TagWithAlbumCount;

pub const PAGE_SIZE: u32 = 20;
/// Minimum album status visible in OPDS (`2 = pics downloaded`, `3 = cbz linked`).
pub const OPDS_MIN_STATUS: i16 = 2;

pub struct PaginatedDocs {
    pub docs: Vec<Album>,
    pub total: i64,
    pub page: u32,
    pub total_pages: u32,
}

async fn count_visible(pool: &PgPool) -> Result<i64, sqlx::Error> {
    query_scalar("SELECT COUNT(*) FROM album WHERE album.status >= $1")
        .bind(OPDS_MIN_STATUS)
        .fetch_one(pool)
        .await
}

async fn find_visible_page(
    pool: &PgPool,
    order_by: &'static str,
    limit: i64,
    offset: i64,
) -> Result<Vec<Album>, sqlx::Error> {
    let mut qb: QueryBuilder<sqlx_postgres::Postgres> = QueryBuilder::new(
        "SELECT album.*, cbz.id as cbz_id FROM album LEFT JOIN cbz ON album.id = cbz.album_id WHERE album.status >= ",
    );
    qb.push_bind(OPDS_MIN_STATUS)
        .push(" ORDER BY ")
        .push(order_by)
        .push(" DESC LIMIT ")
        .push_bind(limit)
        .push(" OFFSET ")
        .push_bind(offset);
    qb.build_query_as().fetch_all(pool).await
}

async fn paginate_visible(
    pool: &PgPool,
    page: u32,
    order_by: &'static str,
) -> Result<PaginatedDocs, sqlx::Error> {
    let total = count_visible(pool).await?;
    let total_pages = pages(total);
    let p = clamp_page(page, total_pages);
    let offset = (p.saturating_sub(1)) as i64 * PAGE_SIZE as i64;
    let docs = find_visible_page(pool, order_by, PAGE_SIZE as i64, offset).await?;
    Ok(PaginatedDocs {
        docs,
        total,
        page: p,
        total_pages,
    })
}

pub async fn fetch_all(pool: &PgPool, page: u32) -> Result<PaginatedDocs, sqlx::Error> {
    paginate_visible(pool, page, "album.updated_at").await
}

pub async fn fetch_recent(pool: &PgPool, page: u32) -> Result<PaginatedDocs, sqlx::Error> {
    paginate_visible(pool, page, "album.created_at").await
}

pub async fn fetch_by_tag(
    pool: &PgPool,
    tag_id: i32,
    page: u32,
) -> Result<PaginatedDocs, sqlx::Error> {
    let album_ids = crate::db::tag::find_album_ids_for_tag(pool, tag_id).await?;
    let visible_ids: HashSet<i32> = if album_ids.is_empty() {
        HashSet::new()
    } else {
        query_scalar::<_, i32>("SELECT id FROM album WHERE id = ANY($1) AND status >= $2")
            .bind(&album_ids)
            .bind(OPDS_MIN_STATUS)
            .fetch_all(pool)
            .await?
            .into_iter()
            .collect()
    };
    let album_ids: Vec<i32> = album_ids
        .into_iter()
        .filter(|id| visible_ids.contains(id))
        .collect();

    let total = album_ids.len() as i64;
    let total_pages = pages(total);
    let p = clamp_page(page, total_pages);
    let offset = (p.saturating_sub(1)) as usize * PAGE_SIZE as usize;
    let page_ids: Vec<i32> = album_ids
        .into_iter()
        .skip(offset)
        .take(PAGE_SIZE as usize)
        .collect();
    let docs = if page_ids.is_empty() {
        Vec::new()
    } else {
        crate::db::album::find_albums_by_ids(pool, &page_ids).await?
    };
    Ok(PaginatedDocs {
        docs,
        total,
        page: p,
        total_pages,
    })
}

pub async fn search_albums(
    pool: &PgPool,
    query: &str,
    page: u32,
) -> Result<PaginatedDocs, sqlx::Error> {
    let pattern = format!("%{}%", query);
    let total: i64 = query_scalar(
        "SELECT COUNT(*) FROM album
         WHERE album.status >= $1
           AND (album.page_title ILIKE $2 OR album.title ILIKE $2)",
    )
    .bind(OPDS_MIN_STATUS)
    .bind(&pattern)
    .fetch_one(pool)
    .await?;
    let total_pages = pages(total);
    let p = clamp_page(page, total_pages);
    let offset = (p.saturating_sub(1)) as i64 * PAGE_SIZE as i64;

    let mut qb: QueryBuilder<sqlx_postgres::Postgres> = QueryBuilder::new(
        "SELECT album.*, cbz.id as cbz_id FROM album LEFT JOIN cbz ON album.id = cbz.album_id WHERE album.status >= ",
    );
    qb.push_bind(OPDS_MIN_STATUS)
        .push(" AND (album.page_title ILIKE ")
        .push_bind(pattern.clone())
        .push(" OR album.title ILIKE ")
        .push_bind(pattern)
        .push(") ORDER BY album.id DESC LIMIT ")
        .push_bind(PAGE_SIZE as i64)
        .push(" OFFSET ")
        .push_bind(offset);
    let docs: Vec<Album> = qb.build_query_as().fetch_all(pool).await?;

    Ok(PaginatedDocs {
        docs,
        total,
        page: p,
        total_pages,
    })
}

/// All tags ordered by name, each carrying its album count.
pub async fn fetch_all_tags_with_counts(
    pool: &PgPool,
) -> Result<Vec<TagWithAlbumCount>, sqlx::Error> {
    crate::db::tag::find_all_with_count(pool).await
}

fn pages(total: i64) -> u32 {
    if total <= 0 {
        return 0;
    }
    ((total as f64) / (PAGE_SIZE as f64)).ceil() as u32
}

fn clamp_page(page: u32, total_pages: u32) -> u32 {
    if total_pages == 0 {
        0
    } else {
        page.clamp(1, total_pages)
    }
}
