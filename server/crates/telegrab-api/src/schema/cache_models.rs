//! Serializable payloads stored in the optional cache.

use crate::schema::album_query::{Album, AlbumSearchResult};
use serde::{Deserialize, Serialize};
use telegrab_model::entity::album::Album as AlbumRow;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CachedAlbumSearchResult {
    pub albums: Vec<AlbumRow>,
    pub total: i32,
    pub page: i32,
    pub page_size: i32,
    pub total_pages: i32,
}

impl CachedAlbumSearchResult {
    pub fn into_result(self) -> AlbumSearchResult {
        AlbumSearchResult {
            albums: self.albums.into_iter().map(Album::from).collect(),
            total: self.total,
            page: self.page,
            page_size: self.page_size,
            total_pages: self.total_pages,
        }
    }
}
