use crate::runtime::util;
use crate::service;
use sqlx_postgres::PgPool;
use std::path::PathBuf;

/// Per-image integrity verdict for an album.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PicState {
    /// File does not exist on disk
    Missing,
    /// File exists and its content hash sidecar matches
    Verified,
    /// File exists but has no hash sidecar (downloads made before hashing)
    Unverified,
    /// File exists but its content hash does not match the sidecar
    Corrupt,
}

/// Per-image integrity verdict with pic metadata
#[derive(Debug, Clone)]
pub struct PicIntegrity {
    pub pic_id: i32,
    pub seq: i32,
    pub url: String,
    pub state: PicState,
}

/// Check every image of an album against the filesystem.
///
/// `pic_dir` is the configured picture root; each album's images live under
/// `<pic_dir>/<url-last-segment>/<formatted-filename>`.
pub async fn check_album_integrity(
    pool: &PgPool,
    doc_id: i32,
    doc_url: &str,
    pic_dir: &str,
) -> std::io::Result<Vec<PicIntegrity>> {
    let pics = service::pic::get_pics_by_doc_id(pool, doc_id)
        .await
        .map_err(|e| std::io::Error::other(e.to_string()))?;
    let total = pics.len();
    let save_dir = PathBuf::from(pic_dir)
        .join(util::url_last_segment(doc_url).unwrap_or_else(|| doc_url.to_string()));

    let mut results = Vec::with_capacity(pics.len());
    for pic in &pics {
        let ext = pic
            .url
            .split('.')
            .next_back()
            .unwrap_or("jpg")
            .to_string();
        let filename = util::format_page_filename(pic.seq as usize, total, &ext);
        let filepath = save_dir.join(filename);
        let state = if !filepath.exists() {
            PicState::Missing
        } else {
            match util::verify_content_hash(&filepath).await {
                Ok(Some(true)) => PicState::Verified,
                Ok(Some(false)) => PicState::Corrupt,
                _ => PicState::Unverified,
            }
        };
        results.push(PicIntegrity {
            pic_id: pic.id,
            seq: pic.seq,
            url: pic.url.clone(),
            state,
        });
    }
    Ok(results)
}

/// Aggregate counts for an album: (missing, corrupt, unverified)
pub async fn album_integrity_counts(
    pool: &PgPool,
    doc_id: i32,
    doc_url: &str,
    pic_dir: &str,
) -> std::io::Result<(usize, usize, usize)> {
    let results = check_album_integrity(pool, doc_id, doc_url, pic_dir).await?;
    let missing = results
        .iter()
        .filter(|r| r.state == PicState::Missing)
        .count();
    let corrupt = results
        .iter()
        .filter(|r| r.state == PicState::Corrupt)
        .count();
    let unverified = results
        .iter()
        .filter(|r| r.state == PicState::Unverified)
        .count();
    Ok((missing, corrupt, unverified))
}
