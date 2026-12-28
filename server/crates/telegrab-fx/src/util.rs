#[cfg(feature = "hash")]
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};

/// 确保目录存在，不存在则创建
pub async fn ensure_dir_exists<P: AsRef<Path>>(p: P) -> std::io::Result<()> {
    let pp = p.as_ref();
    if !pp.exists() {
        tokio::fs::create_dir_all(pp).await?;
    }
    Ok(())
}

/// 格式化图片文件名（按页码补零）
pub fn format_page_filename(page_idx: usize, total_pages: usize, ext: &str) -> String {
    telegrab_domain::download_rules::format_page_filename(page_idx, total_pages, ext)
}

/// 计算文件内容的 SHA-256 hex 摘要
#[cfg(feature = "hash")]
pub async fn content_hash(path: &Path) -> std::io::Result<String> {
    let bytes = tokio::fs::read(path).await?;
    let digest = Sha256::digest(&bytes);
    Ok(hex::encode(digest))
}

/// 内容 hash sidecar 路径（`<file>.sha256`）
#[cfg(feature = "hash")]
fn sidecar_path(path: &Path) -> PathBuf {
    PathBuf::from(format!("{}.sha256", path.display()))
}

/// 写入内容 hash sidecar（`<file>.sha256`，hex 小写）
#[cfg(feature = "hash")]
pub async fn write_content_hash(path: &Path) -> std::io::Result<()> {
    let hash = content_hash(path).await?;
    tokio::fs::write(sidecar_path(path), hash.as_bytes()).await
}

/// 校验已有文件的内容 hash sidecar。
///
/// Returns:
/// - `Some(true)` — sidecar 存在且 hash 匹配（文件完好）
/// - `Some(false)` — sidecar 存在但 hash 不匹配（文件损坏）
/// - `None` — sidecar 不存在（无法判定，需重新下载）
#[cfg(feature = "hash")]
pub async fn verify_content_hash(path: &Path) -> std::io::Result<Option<bool>> {
    let sidecar = sidecar_path(path);
    if !sidecar.exists() {
        return Ok(None);
    }
    let recorded = tokio::fs::read_to_string(sidecar).await?;
    let actual = content_hash(path).await?;
    Ok(Some(recorded.trim() == actual))
}

/// 获取目录下的所有文件（排除子目录）
pub fn get_files_in_dir<P: AsRef<Path>>(dir_path: P) -> std::io::Result<Vec<PathBuf>> {
    let dir = dir_path.as_ref();

    if !dir.is_dir() {
        return Err(std::io::Error::new(
            std::io::ErrorKind::NotFound,
            format!("dir not exists: {}", dir.display()),
        ));
    }

    let mut files = Vec::new();
    for entry in std::fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        if path.is_file() {
            files.push(path);
        }
    }
    Ok(files)
}

/// 提取 URL 最后一段路径作为标识符
pub fn url_last_segment(url: &str) -> Option<String> {
    let parsed_url = url::Url::parse(url).ok()?;
    let last_path_segment = parsed_url.path_segments()?.next_back()?;
    Some(
        url::form_urlencoded::parse(last_path_segment.as_bytes())
            .map(|(key, _)| key)
            .collect(),
    )
}
