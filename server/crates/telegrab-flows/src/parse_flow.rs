//! Flow 1b: pure planning for parsing a telegra.ph page into album fields.

use telegrab_model::entity::album::TelegraphPost;
use time::OffsetDateTime;

#[derive(Debug, Clone)]
pub struct ParsePlan {
    pub title: String,
    pub page_date: Option<OffsetDateTime>,
    pub page_count: i16,
    pub web: String,
    pub image_urls: Vec<String>,
}

/// Convert a parsed page into a persistence plan (no I/O, no writes).
pub fn plan_parsed_album(post: TelegraphPost) -> ParsePlan {
    let page_date = post.date.as_deref().and_then(|date_str| {
        OffsetDateTime::parse(
            date_str,
            &time::format_description::well_known::Iso8601::DEFAULT,
        )
        .ok()
    });
    ParsePlan {
        page_count: post.image_urls.len() as i16,
        title: post.title,
        page_date,
        web: post.url,
        image_urls: post.image_urls,
    }
}
