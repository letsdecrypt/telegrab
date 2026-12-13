//! OPDS-related database queries.

use sqlx_postgres::PgPool;
use telegrab_model::entity::doc::Doc;
use telegrab_model::entity::tag::Tag;

pub const PAGE_SIZE: u32 = 20;

pub struct PaginatedDocs {
    pub docs: Vec<Doc>,
    pub total: i64,
    pub page: u32,
    pub total_pages: u32,
}

pub async fn fetch_all(pool: &PgPool, page: u32) -> Result<PaginatedDocs, sqlx::Error> {
    let total = crate::doc::count(pool).await?;
    let total_pages = pages(total);
    let p = clamp_page(page, total_pages);
    let offset = (p - 1) as i64 * PAGE_SIZE as i64;
    let sort_clause = " ORDER BY doc.updated_at DESC";
    let pagination_clause = format!(" LIMIT {} OFFSET {}", PAGE_SIZE, offset);
    let docs = crate::doc::find_page(pool, sort_clause, &pagination_clause).await?;
    Ok(PaginatedDocs {
        docs,
        total,
        page: p,
        total_pages,
    })
}

pub async fn fetch_recent(pool: &PgPool, page: u32) -> Result<PaginatedDocs, sqlx::Error> {
    let total = crate::doc::count(pool).await?;
    let total_pages = pages(total);
    let p = clamp_page(page, total_pages);
    let offset = (p - 1) as i64 * PAGE_SIZE as i64;
    let sort_clause = " ORDER BY doc.created_at DESC";
    let pagination_clause = format!(" LIMIT {} OFFSET {}", PAGE_SIZE, offset);
    let docs = crate::doc::find_page(pool, sort_clause, &pagination_clause).await?;
    Ok(PaginatedDocs {
        docs,
        total,
        page: p,
        total_pages,
    })
}

pub async fn fetch_by_tag(
    pool: &PgPool,
    tag_id: i32,
    page: u32,
) -> Result<PaginatedDocs, sqlx::Error> {
    let album_ids = crate::tag::find_album_ids_for_tag(pool, tag_id).await?;
    let total = album_ids.len() as i64;
    let total_pages = pages(total);
    let p = clamp_page(page, total_pages);
    let offset = (p - 1) as usize * PAGE_SIZE as usize;
    let page_ids: Vec<i32> = album_ids
        .into_iter()
        .skip(offset)
        .take(PAGE_SIZE as usize)
        .collect();
    let docs = if page_ids.is_empty() {
        Vec::new()
    } else {
        crate::doc::find_by_ids(pool, &page_ids).await?
    };
    Ok(PaginatedDocs {
        docs,
        total,
        page: p,
        total_pages,
    })
}

pub async fn search_docs(
    pool: &PgPool,
    query: &str,
    page: u32,
) -> Result<PaginatedDocs, sqlx::Error> {
    let total = crate::doc::count_by_keyword(pool, &format!("%{}%", query)).await?;
    let total_pages = pages(total);
    let p = clamp_page(page, total_pages);
    let offset = (p - 1) as i32 * PAGE_SIZE as i32;
    let docs =
        crate::doc::search_by_keyword(pool, &format!("%{}%", query), PAGE_SIZE as i32, offset)
            .await?;
    Ok(PaginatedDocs {
        docs,
        total,
        page: p,
        total_pages,
    })
}

pub async fn fetch_all_tags(pool: &PgPool) -> Result<Vec<Tag>, sqlx::Error> {
    let tags_with_count = crate::tag::find_all_with_count(pool).await?;
    Ok(tags_with_count
        .into_iter()
        .map(|t| Tag {
            id: t.id,
            name: t.name,
            description: t.description,
            created_at: t.created_at,
            updated_at: t.updated_at,
        })
        .collect())
}

fn pages(total: i64) -> u32 {
    ((total as f64) / (PAGE_SIZE as f64)).ceil() as u32
}

fn clamp_page(page: u32, total_pages: u32) -> u32 {
    if total_pages == 0 {
        0
    } else {
        page.clamp(1, total_pages)
    }
}
