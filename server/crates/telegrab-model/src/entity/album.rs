use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use time::serde::rfc3339;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "db", derive(sqlx::FromRow))]
#[serde(rename_all = "camelCase")]
pub struct Album {
    pub id: i32,
    pub cbz_id: Option<i32>,
    pub status: i16,
    pub url: String,
    pub page_title: Option<String>,
    #[serde(with = "rfc3339::option")]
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
    #[serde(with = "rfc3339")]
    pub created_at: OffsetDateTime,
    #[serde(with = "rfc3339")]
    pub updated_at: OffsetDateTime,
}

#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "db", derive(sqlx::FromRow))]
#[serde(rename_all = "camelCase")]
pub struct ShimAlbum {
    pub id: i32,
    pub url: String,
    pub page_title: Option<String>,
    pub title: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename = "Page")]
pub struct PageInfo {
    #[serde(rename = "@Image")]
    pub image: usize,
    #[serde(rename = "@Type")]
    #[serde(skip_serializing_if = "Option::is_none")]
    pub page_type: Option<String>,
}

impl PageInfo {
    pub fn with_count(count: usize) -> Vec<Self> {
        (0..count)
            .map(|idx| {
                let type_str = match idx {
                    0 => "FrontCover".into(),
                    _ if idx == count - 1 => "BackCover".into(),
                    _ => "Story".into(),
                };
                Self {
                    image: idx,
                    page_type: Some(type_str),
                }
            })
            .collect()
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "PascalCase")]
pub struct Pages {
    #[serde(rename = "Page")]
    pub page: Vec<PageInfo>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "PascalCase")]
pub struct ComicInfo {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub series: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub number: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub count: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub volume: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub summary: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notes: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub year: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub month: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub day: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub writer: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub penciller: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub inker: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub colorist: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub letterer: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cover_artist: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub editor: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub publisher: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub imprint: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub genre: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tags: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub web: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub page_count: Option<String>,
    pub pages: Pages,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub language: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub format: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub black_and_white: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub characters: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub teams: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub locations: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub scan_information: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub story_arc: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub series_group: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub age_rating: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub community_rating: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub critical_rating: Option<String>,
}

impl From<Album> for ComicInfo {
    fn from(album: Album) -> Self {
        let page_count = album.page_count.unwrap_or(0);
        let page_info = PageInfo::with_count(page_count as usize);
        ComicInfo {
            title: album.title,
            series: album.series,
            number: album.number,
            count: album.count,
            volume: album.volume,
            summary: album.summary,
            notes: album.notes,
            year: album.year,
            month: album.month,
            day: album.day,
            writer: album.writer,
            penciller: album.penciller,
            inker: album.inker,
            colorist: album.colorist,
            letterer: album.letterer,
            cover_artist: album.cover_artist,
            editor: album.editor,
            publisher: album.publisher,
            imprint: album.imprint,
            genre: album.genre,
            tags: album.tags,
            web: album.web,
            page_count: album.page_count.map(|s| s.to_string()),
            pages: Pages { page: page_info },
            language: album.language,
            format: album.format,
            black_and_white: album.black_and_white,
            characters: album.characters,
            teams: album.teams,
            locations: album.locations,
            scan_information: album.scan_information,
            story_arc: album.story_arc,
            series_group: album.series_group,
            age_rating: album.age_rating,
            community_rating: album.community_rating,
            critical_rating: album.critical_rating,
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TelegraphPost {
    pub url: String,
    pub title: String,
    pub date: Option<String>,
    pub image_urls: Vec<String>,
}
