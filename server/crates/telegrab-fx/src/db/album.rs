use sqlx::{AssertSqlSafe, QueryBuilder, query, query_as, query_scalar};
use sqlx_postgres::PgPool;
use telegrab_domain::pagination::{SortColumn, SortSpec};
use telegrab_model::dto::album::{AlbumFilter, UpdateAlbumReq};
use telegrab_model::entity::album::{Album, ShimAlbum};
use time::OffsetDateTime;

pub async fn insert_album(pool: &PgPool, url: &str) -> Result<Album, sqlx::Error> {
    let sql = "INSERT INTO album (url) VALUES ($1) RETURNING *, (SELECT id FROM cbz WHERE album_id = album.id) AS cbz_id";
    query_as(sql).bind(url).fetch_one(pool).await
}

pub async fn find_album_by_url(pool: &PgPool, url: &str) -> Result<Option<Album>, sqlx::Error> {
    let sql = "SELECT album.*, cbz.id as cbz_id FROM album left join cbz on album.id = cbz.album_id WHERE url = $1";
    query_as(sql).bind(url).fetch_optional(pool).await
}

pub async fn find_album_by_id(pool: &PgPool, id: i32) -> Result<Album, sqlx::Error> {
    let sql = "SELECT album.*, cbz.id as cbz_id FROM album left join cbz on album.id = cbz.album_id WHERE album.id = $1";
    query_as(sql).bind(id).fetch_one(pool).await
}

pub async fn find_random(pool: &PgPool) -> Result<Album, sqlx::Error> {
    let sql = "SELECT album.*, cbz.id as cbz_id FROM album left join cbz on album.id = cbz.album_id ORDER BY RANDOM() LIMIT 1";
    query_as(sql).fetch_one(pool).await
}

pub async fn find_random_excluding(
    pool: &PgPool,
    exclude_ids: &[i32],
) -> Result<Album, sqlx::Error> {
    let mut qb: QueryBuilder<sqlx_postgres::Postgres> = QueryBuilder::new(
        "SELECT album.*, cbz.id as cbz_id FROM album left join cbz on album.id = cbz.album_id",
    );
    if !exclude_ids.is_empty() {
        qb.push(" WHERE album.id <> ALL(")
            .push_bind(exclude_ids.to_vec())
            .push(")");
    }
    qb.push(" ORDER BY RANDOM() LIMIT 1");
    qb.build_query_as().fetch_one(pool).await
}

pub async fn find_albums_by_ids(pool: &PgPool, ids: &[i32]) -> Result<Vec<Album>, sqlx::Error> {
    let sql = "SELECT album.*, cbz.id as cbz_id FROM album left join cbz on album.id = cbz.album_id WHERE album.id = ANY($1)";
    query_as(sql).bind(ids).fetch_all(pool).await
}

pub async fn find_albums_paginated(
    pool: &PgPool,
    sort_clause: &str,
    pagination_clause: &str,
) -> Result<Vec<Album>, sqlx::Error> {
    let sql = AssertSqlSafe(format!(
        "SELECT album.*, cbz.id as cbz_id FROM album left join cbz on album.id = cbz.album_id{}{}",
        sort_clause, pagination_clause
    ));
    query_as(sql).fetch_all(pool).await
}

pub async fn count_albums(pool: &PgPool) -> Result<i64, sqlx::Error> {
    let sql = "SELECT COUNT(*) FROM album";
    query_scalar(sql).fetch_one(pool).await
}

pub async fn find_parsed_albums(pool: &PgPool) -> Result<Vec<ShimAlbum>, sqlx::Error> {
    let sql = "SELECT album.id, cbz.id as cbz_id, url, page_title, title FROM album left join cbz on album.id = cbz.album_id WHERE status > 0 ORDER BY album.id";
    query_as::<_, ShimAlbum>(sql).fetch_all(pool).await
}

pub async fn find_unparsed_albums(pool: &PgPool) -> Result<Vec<Album>, sqlx::Error> {
    let sql = "SELECT album.*, cbz.id as cbz_id FROM album left join cbz on album.id = cbz.album_id WHERE status = 0";
    query_as(sql).fetch_all(pool).await
}

pub async fn delete_album_by_id(pool: &PgPool, id: i32) -> Result<u64, sqlx::Error> {
    let sql = "DELETE FROM album WHERE id = $1";
    query(sql)
        .bind(id)
        .execute(pool)
        .await
        .map(|r| r.rows_affected())
}

pub async fn update_album_by_id(
    pool: &PgPool,
    id: i32,
    req: UpdateAlbumReq,
) -> Result<Album, sqlx::Error> {
    let sql = r#"UPDATE album
    SET page_title = $1,
        page_date = $2,
        title = $3,
        series = $4,
        number = $5,
        count = $6,
        volume = $7,
        summary = $8,
        notes = $9,
        year = $10,
        month = $11,
        day = $12,
        writer = $13,
        penciller = $14,
        inker = $15,
        colorist = $16,
        letterer = $17,
        cover_artist = $18,
        editor = $19,
        publisher = $20,
        imprint = $21,
        genre = $22,
        tags = $23,
        web = $24,
        page_count = $25,
        language = $26,
        format = $27,
        black_and_white = $28,
        characters = $29,
        teams = $30,
        locations = $31,
        scan_information = $32,
        story_arc = $33,
        series_group = $34,
        age_rating = $35,
        community_rating = $36,
        critical_rating = $37,
        updated_at = now()
    WHERE id = $38
    RETURNING *, (SELECT id FROM cbz WHERE album_id = album.id) AS cbz_id
    "#;

    query_as(sql)
        .bind(req.page_title)
        .bind(req.page_date)
        .bind(req.title)
        .bind(req.series)
        .bind(req.number)
        .bind(req.count)
        .bind(req.volume)
        .bind(req.summary)
        .bind(req.notes)
        .bind(req.year)
        .bind(req.month)
        .bind(req.day)
        .bind(req.writer)
        .bind(req.penciller)
        .bind(req.inker)
        .bind(req.colorist)
        .bind(req.letterer)
        .bind(req.cover_artist)
        .bind(req.editor)
        .bind(req.publisher)
        .bind(req.imprint)
        .bind(req.genre)
        .bind(req.tags)
        .bind(req.web)
        .bind(req.page_count)
        .bind(req.language)
        .bind(req.format)
        .bind(req.black_and_white)
        .bind(req.characters)
        .bind(req.teams)
        .bind(req.locations)
        .bind(req.scan_information)
        .bind(req.story_arc)
        .bind(req.series_group)
        .bind(req.age_rating)
        .bind(req.community_rating)
        .bind(req.critical_rating)
        .bind(id)
        .fetch_one(pool)
        .await
}

#[allow(clippy::too_many_arguments)]
pub async fn save_parsed_album(
    pool: &PgPool,
    id: i32,
    title: String,
    parsed_date: Option<OffsetDateTime>,
    page_count: i16,
    web: String,
    urls: &[&str],
    seqs: &[i32],
) -> Result<Album, sqlx::Error> {
    let mut tx = pool.begin().await?;

    let doc_sql = r#"UPDATE album SET page_title = $1, page_date = $2, page_count = $3, web = $4, status = 1 WHERE id = $5 RETURNING *, (SELECT id FROM cbz WHERE album_id = $5) AS cbz_id"#;
    let album = query_as(doc_sql)
        .bind(title)
        .bind(parsed_date)
        .bind(page_count)
        .bind(web)
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;

    let pic_sql = r#"INSERT INTO pic (album_id, url, seq)
        SELECT $1, t.url, t.seq FROM UNNEST($2::text[], $3::int[]) AS t(url, seq)
        ON CONFLICT (album_id, url, seq) DO NOTHING"#;
    query(pic_sql)
        .bind(id)
        .bind(urls)
        .bind(seqs)
        .execute(&mut *tx)
        .await?;

    tx.commit().await?;
    Ok(album)
}

pub async fn update_album_status(pool: &PgPool, id: i32, status: i16) -> Result<u64, sqlx::Error> {
    let sql = "UPDATE album SET status = $1 WHERE id = $2";
    query(sql)
        .bind(status)
        .bind(id)
        .execute(pool)
        .await
        .map(|r| r.rows_affected())
}

pub async fn find_by_cursor(
    pool: &PgPool,
    where_op: &str,
    cursor: i32,
    limit: i64,
    order_by: &str,
) -> Result<Vec<Album>, sqlx::Error> {
    let main_sql =
        "SELECT album.*, cbz.id as cbz_id FROM album left join cbz on album.id = cbz.album_id";
    let where_clause = format!("WHERE album.id {} $1", where_op);
    let sql = AssertSqlSafe(format!(
        "{} {} {} LIMIT $2",
        main_sql, where_clause, order_by
    ));
    query_as(sql).bind(cursor).bind(limit).fetch_all(pool).await
}

pub async fn find_first_page(
    pool: &PgPool,
    limit: i64,
    order_by: &str,
) -> Result<Vec<Album>, sqlx::Error> {
    let main_sql =
        "SELECT album.*, cbz.id as cbz_id FROM album left join cbz on album.id = cbz.album_id";
    let sql = AssertSqlSafe(format!("{} {} LIMIT $1", main_sql, order_by));
    query_as(sql).bind(limit).fetch_all(pool).await
}

pub async fn search_albums_by_keyword(
    pool: &PgPool,
    pattern: &str,
    limit: i32,
    offset: i32,
) -> Result<Vec<Album>, sqlx::Error> {
    let sql = r#"
        SELECT album.*, cbz.id as cbz_id
        FROM album
        LEFT JOIN cbz ON album.id = cbz.album_id
        WHERE album.page_title ILIKE $1 OR album.title ILIKE $1
        ORDER BY album.id DESC
        LIMIT $2 OFFSET $3
    "#;
    query_as(sql)
        .bind(pattern)
        .bind(limit)
        .bind(offset)
        .fetch_all(pool)
        .await
}

pub async fn count_albums_by_keyword(pool: &PgPool, pattern: &str) -> Result<i64, sqlx::Error> {
    let sql = r#"
        SELECT COUNT(*)
        FROM album
        WHERE album.page_title ILIKE $1 OR album.title ILIKE $1
    "#;
    query_scalar(sql).bind(pattern).fetch_one(pool).await
}

/// Keyword search restricted to albums tagged with ALL of the given tag ids.
/// `tag_ids` must be non-empty; values are bound as parameters.
pub async fn search_albums_by_keyword_tagged(
    pool: &PgPool,
    pattern: &str,
    tag_ids: &[i32],
    limit: i32,
    offset: i32,
) -> Result<Vec<Album>, sqlx::Error> {
    let mut qb: QueryBuilder<sqlx_postgres::Postgres> = QueryBuilder::new(
        "SELECT album.*, cbz.id as cbz_id FROM album left join cbz on album.id = cbz.album_id WHERE ",
    );
    qb.push("(");
    qb.push("album.page_title ILIKE ")
        .push_bind(pattern.to_string());
    qb.push(" OR album.title ILIKE ")
        .push_bind(pattern.to_string());
    qb.push(") AND album.id IN (SELECT album_id FROM album_tag WHERE tag_id = ANY(")
        .push_bind(tag_ids.to_vec())
        .push(") GROUP BY album_id HAVING COUNT(DISTINCT tag_id) = ")
        .push_bind(tag_ids.len() as i64)
        .push(")");
    qb.push(" ORDER BY album.id DESC LIMIT ")
        .push_bind(limit)
        .push(" OFFSET ")
        .push_bind(offset);
    qb.build_query_as().fetch_all(pool).await
}

pub async fn count_albums_by_keyword_tagged(
    pool: &PgPool,
    pattern: &str,
    tag_ids: &[i32],
) -> Result<i64, sqlx::Error> {
    let mut qb: QueryBuilder<sqlx_postgres::Postgres> =
        QueryBuilder::new("SELECT COUNT(*) FROM album WHERE ");
    qb.push("(");
    qb.push("album.page_title ILIKE ")
        .push_bind(pattern.to_string());
    qb.push(" OR album.title ILIKE ")
        .push_bind(pattern.to_string());
    qb.push(") AND album.id IN (SELECT album_id FROM album_tag WHERE tag_id = ANY(")
        .push_bind(tag_ids.to_vec())
        .push(") GROUP BY album_id HAVING COUNT(DISTINCT tag_id) = ")
        .push_bind(tag_ids.len() as i64)
        .push(")");
    qb.build_query_scalar().fetch_one(pool).await
}

/// Push the WHERE conditions derived from `filter` onto the query builder.
/// All values are bound as parameters; only the constant SQL structure is built here.
fn push_album_filter_conditions(
    qb: &mut QueryBuilder<sqlx_postgres::Postgres>,
    filter: &AlbumFilter,
) {
    qb.push("1=1");
    if let Some(status) = filter.status {
        qb.push(" AND album.status = ").push_bind(status);
    }
    if let Some(min) = filter.min_count {
        qb.push(" AND album.page_count >= ").push_bind(min as i16);
    }
    if let Some(max) = filter.max_count {
        qb.push(" AND album.page_count <= ").push_bind(max as i16);
    }
    if let Some(date) = filter.date_from {
        qb.push(" AND album.page_date >= ").push_bind(date);
    }
    if let Some(date) = filter.date_to {
        qb.push(" AND album.page_date <= ").push_bind(date);
    }
    if let Some(tag_ids) = filter.tag_ids.as_deref().filter(|ids| !ids.is_empty()) {
        qb.push(" AND album.id IN (SELECT album_id FROM album_tag WHERE tag_id = ANY(")
            .push_bind(tag_ids.to_vec())
            .push(") GROUP BY album_id HAVING COUNT(DISTINCT tag_id) = ")
            .push_bind(tag_ids.len() as i64)
            .push(")");
    }
}

/// Count docs matching the filter
pub async fn count_albums_filtered(
    pool: &PgPool,
    filter: &AlbumFilter,
) -> Result<i64, sqlx::Error> {
    let mut qb: QueryBuilder<sqlx_postgres::Postgres> =
        QueryBuilder::new("SELECT COUNT(*) FROM album WHERE ");
    push_album_filter_conditions(&mut qb, filter);
    qb.build_query_scalar().fetch_one(pool).await
}

/// List albums matching the filter with LIMIT/OFFSET pagination.
///
/// Sorting is expressed as a structured `SortSpec` (domain type); SQL column
/// names come only from a whitelist inside `SortSpec`, and values are bound.
pub async fn find_albums_filtered(
    pool: &PgPool,
    filter: &AlbumFilter,
    sort: &SortSpec,
    limit: i64,
    offset: i64,
) -> Result<Vec<Album>, sqlx::Error> {
    let mut qb: QueryBuilder<sqlx_postgres::Postgres> = QueryBuilder::new(
        "SELECT album.*, cbz.id as cbz_id FROM album left join cbz on album.id = cbz.album_id WHERE ",
    );
    push_album_filter_conditions(&mut qb, filter);
    let dir = sort.sql_direction();
    qb.push(" ORDER BY ");
    if sort.column == SortColumn::Id {
        qb.push("album.id ").push(dir);
    } else {
        qb.push(sort.sql_column())
            .push(" ")
            .push(dir)
            .push(", album.id ")
            .push(dir);
    }
    qb.push(" LIMIT ")
        .push_bind(limit)
        .push(" OFFSET ")
        .push_bind(offset);
    qb.build_query_as().fetch_all(pool).await
}
