//! OPDS business logic — entry resolution, CBZ page streaming.

use crate::db;
use sqlx_postgres::PgPool;
use std::io::Read;
use telegrab_model::entity::album::Album;
use telegrab_model::entity::cbz::Cbz;
use telegrab_model::entity::pic::Pic;
use telegrab_model::entity::tag::Tag;

pub const PSE_NS: &str = "http://vaemendis.net/opds-pse/ns";
pub const PSE_STREAM_REL: &str = "http://vaemendis.net/opds-pse/stream";

pub struct ResolvedEntry {
    pub album: Album,
    pub tags: Vec<Tag>,
    pub cover_url: Option<String>,
    pub cbz_download_url: Option<String>,
}

pub struct StreamedPage {
    pub data: Vec<u8>,
    pub mime_type: String,
}

pub async fn resolve_entries(
    pool: &PgPool,
    docs: Vec<Album>,
    pic_dir: &str,
    base_url: &str,
) -> Result<Vec<ResolvedEntry>, sqlx::Error> {
    let mut entries = Vec::with_capacity(docs.len());
    for album in docs {
        let tags = db::tag::find_for_album(pool, album.id).await?;
        let cover_url = resolve_cover_url_for_doc(pool, &album, pic_dir, base_url).await;
        let cbz_download_url = resolve_cbz_url_for_doc(pool, &album, base_url).await;
        entries.push(ResolvedEntry {
            album,
            tags,
            cover_url,
            cbz_download_url,
        });
    }
    Ok(entries)
}

pub async fn resolve_cover_url_for_doc(
    pool: &PgPool,
    album: &Album,
    _pic_dir: &str,
    base_url: &str,
) -> Option<String> {
    let pic: Pic = db::pic::find_cover_by_album_id(pool, album.id).await.ok()?;
    let dir = crate::util::url_last_segment(&album.url)?;
    let ext = pic.url.split('.').next_back().unwrap_or("jpg");
    let total = album.page_count.map(|n| n as usize).unwrap_or(1);
    let filename = crate::util::format_page_filename(pic.seq as usize, total, ext);
    Some(format!("{}/resource/pic/{}/{}", base_url, dir, filename))
}

pub async fn resolve_cbz_url_for_doc(
    pool: &PgPool,
    album: &Album,
    base_url: &str,
) -> Option<String> {
    let cbz: Cbz = db::cbz::find_cbz_by_album_id(pool, album.id)
        .await
        .ok()
        .flatten()?;
    Some(format!("{}/resource/cbz/{}", base_url, cbz.path))
}

/// Read a single page image from a CBZ file.
/// Pages are 0-indexed (per OPDS-PSE spec). ComicInfo.xml is skipped.
pub fn stream_page_image(cbz_path_on_disk: &str, page: usize) -> Result<StreamedPage, String> {
    let file =
        std::fs::File::open(cbz_path_on_disk).map_err(|e| format!("Cannot open CBZ: {}", e))?;
    let mut archive =
        zip::ZipArchive::new(file).map_err(|e| format!("Cannot read CBZ archive: {}", e))?;

    let mut image_entries: Vec<usize> = Vec::new();
    for i in 0..archive.len() {
        let entry = archive
            .by_index(i)
            .map_err(|e| format!("Cannot read archive entry: {}", e))?;
        let name = entry.name().to_lowercase();
        if name == "comicinfo.xml" || name.ends_with('/') {
            continue;
        }
        image_entries.push(i);
    }

    if page >= image_entries.len() {
        return Err(format!(
            "Page {} out of range ({} pages total)",
            page,
            image_entries.len()
        ));
    }

    let idx = image_entries[page];
    let mut entry = archive
        .by_index(idx)
        .map_err(|e| format!("Cannot read page: {}", e))?;

    let name = entry.name().to_lowercase();
    let mime = if name.ends_with(".png") {
        "image/png"
    } else if name.ends_with(".gif") {
        "image/gif"
    } else {
        "image/jpeg"
    };

    let mut data = Vec::with_capacity(entry.size() as usize);
    entry
        .read_to_end(&mut data)
        .map_err(|e| format!("Cannot read page data: {}", e))?;

    Ok(StreamedPage {
        data,
        mime_type: mime.to_string(),
    })
}

/// Count image pages in a CBZ file (excluding ComicInfo.xml).
pub fn count_pages_in_cbz(cbz_path_on_disk: &str) -> Result<usize, String> {
    let file =
        std::fs::File::open(cbz_path_on_disk).map_err(|e| format!("Cannot open CBZ: {}", e))?;
    let archive =
        zip::ZipArchive::new(file).map_err(|e| format!("Cannot read CBZ archive: {}", e))?;

    let count = archive.len().saturating_sub(
        archive
            .file_names()
            .filter(|n| n.to_lowercase() == "comicinfo.xml")
            .count(),
    );
    Ok(count)
}
