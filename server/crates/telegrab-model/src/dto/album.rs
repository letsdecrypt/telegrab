use async_graphql::Enum;
use serde::Deserialize;
use time::OffsetDateTime;

/// Semantic album status, derived from the raw `album.status` integer column.
///
/// Kept alongside the raw `status: Int!` field during the compatibility
/// window; new clients should prefer this enum.
#[derive(Debug, Copy, Clone, Eq, PartialEq, Enum)]
pub enum AlbumStatus {
    /// Imported, not parsed yet
    Imported,
    /// Parsing / downloading in progress
    Processing,
    /// Complete
    Complete,
}

impl AlbumStatus {
    /// Map the raw integer status column to the semantic enum
    pub fn from_raw(raw: i16) -> Self {
        match raw {
            0 => Self::Imported,
            1 => Self::Processing,
            _ => Self::Complete,
        }
    }
}

/// Sort field for album listings
#[derive(Debug, Copy, Clone, Eq, PartialEq, Enum)]
pub enum AlbumSortBy {
    /// Internal database id (import order)
    Id,
    /// Album title
    Title,
    /// Publication date (page_date)
    PageDate,
    /// Number of images
    PageCount,
}

/// Combined filters for album listings.
/// All fields are optional and combined with logical AND; empty filter matches everything.
#[derive(Debug, Clone, Default)]
pub struct AlbumFilter {
    /// Exact album.status match
    pub status: Option<i16>,
    /// Albums tagged with ALL of these tag ids
    pub tag_ids: Option<Vec<i32>>,
    /// Inclusive lower bound on page_date
    pub date_from: Option<OffsetDateTime>,
    /// Inclusive upper bound on page_date
    pub date_to: Option<OffsetDateTime>,
    /// Inclusive lower bound on image count
    pub min_count: Option<i32>,
    /// Inclusive upper bound on image count
    pub max_count: Option<i32>,
}

impl AlbumFilter {
    /// True when no filter condition is set
    pub fn is_empty(&self) -> bool {
        self.status.is_none()
            && self.tag_ids.is_none()
            && self.date_from.is_none()
            && self.date_to.is_none()
            && self.min_count.is_none()
            && self.max_count.is_none()
    }
}

// 创建用户的请求体（API 入参）
#[derive(Debug, Clone, Deserialize)]
pub struct CreateAlbumReq {
    pub url: String,
}

// 更新文档的请求体（API 入参）
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateAlbumReq {
    pub page_title: Option<String>,
    #[serde(default, with = "time::serde::rfc3339::option")]
    pub page_date: Option<OffsetDateTime>,
    pub title: Option<String>,
    pub series: Option<String>,
    pub number: Option<String>,
    pub count: Option<String>,
    pub volume: Option<String>,
    pub summary: Option<String>,
    pub notes: Option<String>,
    pub year: Option<i32>,
    pub month: Option<i32>,
    pub day: Option<i32>,
    pub writer: Option<String>,
    pub penciller: Option<String>,
    pub inker: Option<String>,
    pub colorist: Option<String>,
    pub letterer: Option<String>,
    pub cover_artist: Option<String>,
    pub editor: Option<String>,
    pub publisher: Option<String>,
    pub imprint: Option<String>,
    pub genre: Option<String>,
    pub tags: Option<String>,
    pub web: Option<String>,
    pub page_count: Option<i16>,
    pub language: Option<String>,
    pub format: Option<String>,
    pub black_and_white: Option<bool>,
    pub characters: Option<String>,
    pub teams: Option<String>,
    pub locations: Option<String>,
    pub scan_information: Option<String>,
    pub story_arc: Option<String>,
    pub series_group: Option<String>,
    pub age_rating: Option<String>,
    pub community_rating: Option<String>,
    pub critical_rating: Option<String>,
}
