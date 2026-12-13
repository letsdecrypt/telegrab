//! OPDS 2.0 JSON-LD serialization types.

use serde::Serialize;

#[derive(Serialize)]
pub struct OpdsFeed {
    pub metadata: FeedMetadata,
    pub links: Vec<OpdsLink>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub publications: Option<Vec<OpdsPublication>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub groups: Option<Vec<OpdsGroup>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub facets: Option<Vec<OpdsFacet>>,
}

#[derive(Serialize)]
pub struct FeedMetadata {
    pub title: String,
    #[serde(rename = "numberOfItems", skip_serializing_if = "Option::is_none")]
    pub number_of_items: Option<i64>,
    #[serde(rename = "itemsPerPage", skip_serializing_if = "Option::is_none")]
    pub items_per_page: Option<u32>,
    #[serde(rename = "currentPage", skip_serializing_if = "Option::is_none")]
    pub current_page: Option<u32>,
    pub modified: String,
}

#[derive(Serialize)]
pub struct OpdsLink {
    pub rel: String,
    pub href: String,
    #[serde(rename = "type")]
    pub link_type: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
}

#[derive(Serialize)]
pub struct OpdsGroup {
    pub metadata: GroupMeta,
    pub links: Vec<OpdsLink>,
}

#[derive(Serialize)]
pub struct GroupMeta {
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    #[serde(rename = "numberOfItems", skip_serializing_if = "Option::is_none")]
    pub number_of_items: Option<i64>,
}

#[derive(Serialize)]
pub struct OpdsFacet {
    pub metadata: FacetMeta,
    pub links: Vec<OpdsLink>,
}

#[derive(Serialize)]
pub struct FacetMeta {
    pub title: String,
}

#[derive(Serialize)]
pub struct OpdsPublication {
    pub metadata: PubMetadata,
    pub links: Vec<OpdsLink>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub images: Option<Vec<OpdsImage>>,
}

#[derive(Serialize)]
pub struct PubMetadata {
    #[serde(rename = "@type", skip_serializing_if = "Option::is_none")]
    pub pub_type: Option<String>,
    pub title: String,
    pub identifier: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub author: Option<Vec<AuthorObj>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub publisher: Option<PublisherObj>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub language: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub published: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub modified: Option<String>,
    #[serde(rename = "numberOfPages", skip_serializing_if = "Option::is_none")]
    pub number_of_pages: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subject: Option<Vec<SubjectObj>>,
}

#[derive(Serialize)]
pub struct AuthorObj {
    pub name: String,
}

#[derive(Serialize)]
pub struct PublisherObj {
    pub name: String,
}

#[derive(Serialize)]
pub struct SubjectObj {
    pub name: String,
    #[serde(rename = "sortAs", skip_serializing_if = "Option::is_none")]
    pub sort_as: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub links: Option<Vec<OpdsLink>>,
}

#[derive(Serialize)]
pub struct OpdsImage {
    pub href: String,
    #[serde(rename = "type")]
    pub link_type: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub width: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub height: Option<u32>,
}
