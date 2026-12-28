//! Library-wide statistics (counts + on-disk storage usage).

use crate::schema::helper::ArcStoragePaths;
use crate::schema::{ArcPgPool, album_query::Album};
use async_graphql::{Context, Object, SimpleObject};
use serde::{Deserialize, Serialize};
use std::path::Path;
use telegrab_fx::cache::CacheClient;
use telegrab_model::entity::album::Album as AlbumRow;

/// Aggregate library statistics
#[derive(SimpleObject, Debug, Clone, Serialize, Deserialize)]
pub struct Stats {
    /// Total albums (docs)
    pub album_count: i64,
    /// Total images (pics)
    pub image_count: i64,
    /// Total tags
    pub tag_count: i64,
    /// Total CBZ archives registered
    pub cbz_count: i64,
    /// Persisted tasks currently in the Failed state
    pub failed_task_count: i64,
    /// Bytes occupied by the picture directory
    pub pic_bytes: u64,
    /// Bytes occupied by the CBZ directory
    pub cbz_bytes: u64,
    /// pic_bytes + cbz_bytes
    pub storage_bytes: u64,
}

/// Duplicate album group: albums sharing the same normalized title
#[derive(SimpleObject, Debug, Clone)]
pub struct DuplicateGroup {
    /// Normalized title the albums share
    pub key: String,
    /// Albums in this group
    pub albums: Vec<Album>,
}

/// Normalize a title for duplicate comparison: lowercase, keep only
/// alphanumeric characters (unicode aware), drop everything else.
pub fn normalize_title(title: &str) -> String {
    title
        .chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(|c| c.to_lowercase())
        .collect()
}

#[derive(Default)]
pub struct StatsQuery;

#[Object]
impl StatsQuery {
    /// Aggregate library statistics
    async fn stats(&self, ctx: &Context<'_>) -> async_graphql::Result<Stats> {
        let pool = ctx.data::<ArcPgPool>()?;
        let paths = ctx.data::<ArcStoragePaths>()?;
        let cache = ctx.data::<CacheClient>()?;
        if let Some(cached) = cache.get_versioned_json::<Stats>("stats", "overview").await {
            return Ok(cached);
        }

        let row = sqlx::query_as::<_, (i64, i64, i64, i64, i64)>(
            "SELECT
                (SELECT COUNT(*) FROM album),
                (SELECT COUNT(*) FROM pic),
                (SELECT COUNT(*) FROM tag),
                (SELECT COUNT(*) FROM cbz),
                (SELECT COUNT(*) FROM task WHERE status = 'Failed')",
        )
        .fetch_one(pool)
        .await?;

        let pic_dir = paths.pic_dir.clone();
        let cbz_dir = paths.cbz_dir.clone();
        let (pic_bytes, cbz_bytes) = tokio::task::spawn_blocking(move || {
            (dir_size(Path::new(&pic_dir)), dir_size(Path::new(&cbz_dir)))
        })
        .await
        .unwrap_or((0, 0));

        let stats = Stats {
            album_count: row.0,
            image_count: row.1,
            tag_count: row.2,
            cbz_count: row.3,
            failed_task_count: row.4,
            pic_bytes,
            cbz_bytes,
            storage_bytes: pic_bytes + cbz_bytes,
        };
        cache
            .set_versioned_json("stats", "overview", &stats, Some(60))
            .await;
        Ok(stats)
    }

    /// Albums whose (page) titles normalize to the same string. Only groups
    /// with 2+ albums are returned. URL duplicates cannot exist (unique
    /// constraint) — this catches re-uploads under different URLs.
    async fn duplicate_albums(
        &self,
        ctx: &Context<'_>,
    ) -> async_graphql::Result<Vec<DuplicateGroup>> {
        let pool = ctx.data::<ArcPgPool>()?;
        let docs: Vec<AlbumRow> = sqlx::query_as(
            "SELECT album.*, cbz.id as cbz_id FROM album
             LEFT JOIN cbz ON cbz.album_id = album.id
             WHERE album.title IS NOT NULL OR album.page_title IS NOT NULL",
        )
        .fetch_all(pool)
        .await?;

        // group by normalized title; skip empty keys (untitled albums)
        let mut groups: std::collections::HashMap<String, Vec<AlbumRow>> =
            std::collections::HashMap::new();
        for album in docs {
            let Some(raw) = album.title.as_ref().or(album.page_title.as_ref()) else {
                continue;
            };
            let key = normalize_title(raw);
            if key.len() < 3 {
                // too short to be a meaningful signature
                continue;
            }
            groups.entry(key).or_default().push(album);
        }

        let mut result: Vec<DuplicateGroup> = groups
            .into_iter()
            .filter(|(_, docs)| docs.len() > 1)
            .map(|(key, docs)| DuplicateGroup {
                key,
                albums: docs.into_iter().map(Into::into).collect(),
            })
            .collect();
        result.sort_by_key(|g| std::cmp::Reverse(g.albums.len()));
        Ok(result)
    }
}

fn dir_size(path: &Path) -> u64 {
    if !path.is_dir() {
        return 0;
    }
    let mut total = 0;
    let Ok(entries) = std::fs::read_dir(path) else {
        return 0;
    };
    for entry in entries.flatten() {
        let Ok(meta) = entry.metadata() else { continue };
        if meta.is_dir() {
            total += dir_size(&entry.path());
        } else {
            total += meta.len();
        }
    }
    total
}

#[cfg(test)]
mod tests {
    use super::normalize_title;

    #[test]
    fn normalize_keeps_alphanumerics_and_lowercases() {
        assert_eq!(
            normalize_title("(C95) [Circle] Title! 大丈夫"),
            "c95circletitle大丈夫"
        );
    }

    #[test]
    fn normalize_ignores_whitespace_and_punctuation() {
        assert_eq!(normalize_title("Hello   World."), "helloworld");
        assert_eq!(normalize_title("hello world"), "helloworld");
    }

    #[test]
    fn normalize_empty_for_symbols_only() {
        assert_eq!(normalize_title("・。！！"), "");
    }
}
