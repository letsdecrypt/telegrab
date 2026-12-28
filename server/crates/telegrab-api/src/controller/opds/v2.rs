//! OPDS 2.0 — JSON-LD feeds for modern e-reader compatibility.

use crate::Result;
use crate::state::AppState;
use axum::Router;
use axum::extract::{Path, Query, State};
use axum::http::header;
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use serde::Deserialize;
use telegrab_fx::db::opds::PaginatedDocs;
use telegrab_fx::opds::{self, ResolvedEntry};
use telegrab_model::dto::opds::*;
use time::OffsetDateTime;

pub fn routers() -> Router<AppState> {
    Router::new()
        .route("/root.json", get(root_nav))
        .route("/tags.json", get(tags_nav))
        .route("/publications.json", get(publications))
        .route("/search.json", get(search))
        .route("/group/tag/{id}", get(group_by_tag))
}

#[derive(Deserialize)]
struct PageQuery {
    #[serde(default = "default_page")]
    page: u32,
    #[serde(default)]
    sort: Option<String>,
}

#[derive(Deserialize)]
struct SearchQuery {
    q: String,
    #[serde(default = "default_page")]
    page: u32,
}

fn default_page() -> u32 {
    1
}

// ── Handlers ─────────────────────────────────────────────

async fn root_nav(State(state): State<AppState>) -> Result<Response> {
    let base = &state.base_url;

    let groups = vec![
        OpdsGroup {
            metadata: GroupMeta {
                title: "All Publications".into(),
                description: Some("Browse all available publications".into()),
                number_of_items: None,
            },
            links: vec![OpdsLink {
                rel: "self".into(),
                href: format!("{}/opds/v2/publications.json", base),
                link_type: "application/opds+json".into(),
                title: None,
            }],
        },
        OpdsGroup {
            metadata: GroupMeta {
                title: "Recently Added".into(),
                description: Some("Most recently added publications".into()),
                number_of_items: None,
            },
            links: vec![OpdsLink {
                rel: "self".into(),
                href: format!("{}/opds/v2/publications.json?sort=recent", base),
                link_type: "application/opds+json".into(),
                title: None,
            }],
        },
        OpdsGroup {
            metadata: GroupMeta {
                title: "Browse by Tag".into(),
                description: Some("All tags in the library, grouped for browsing".into()),
                number_of_items: None,
            },
            links: vec![OpdsLink {
                rel: "self".into(),
                href: format!("{}/opds/v2/tags.json", base),
                link_type: "application/opds+json".into(),
                title: None,
            }],
        },
    ];

    let feed = OpdsFeed {
        metadata: FeedMetadata {
            title: "Telegrab Library".into(),
            number_of_items: None,
            items_per_page: None,
            current_page: None,
            modified: now_iso(),
        },
        links: vec![
            OpdsLink {
                rel: "self".into(),
                href: format!("{}/opds/v2/root.json", base),
                link_type: "application/opds+json".into(),
                title: None,
            },
            OpdsLink {
                rel: "search".into(),
                href: format!("{}/opds/v2/search.json?q={{searchTerms}}", base),
                link_type: "application/opds+json".into(),
                title: None,
            },
        ],
        publications: None,
        groups: Some(groups),
        facets: None,
    };

    opds_json_response(&feed)
}

/// Tag directory feed: one group per tag, each carrying its album count.
async fn tags_nav(State(state): State<AppState>) -> Result<Response> {
    let base = &state.base_url;
    let tags = telegrab_fx::db::opds::fetch_all_tags_with_counts(&state.db_pool).await?;

    let groups: Vec<OpdsGroup> = tags
        .into_iter()
        .map(|tag| OpdsGroup {
            metadata: GroupMeta {
                title: format!("Tag: {}", tag.name),
                description: tag.description,
                number_of_items: Some(tag.album_count),
            },
            links: vec![OpdsLink {
                rel: "self".into(),
                href: format!("{}/opds/v2/group/tag/{}", base, tag.id),
                link_type: "application/opds+json".into(),
                title: Some(tag.name),
            }],
        })
        .collect();

    let feed = OpdsFeed {
        metadata: FeedMetadata {
            title: "Browse by Tag".into(),
            number_of_items: None,
            items_per_page: None,
            current_page: None,
            modified: now_iso(),
        },
        links: vec![
            OpdsLink {
                rel: "self".into(),
                href: format!("{}/opds/v2/tags.json", base),
                link_type: "application/opds+json".into(),
                title: None,
            },
            OpdsLink {
                rel: "start".into(),
                href: format!("{}/opds/v2/root.json", base),
                link_type: "application/opds+json".into(),
                title: None,
            },
        ],
        publications: None,
        groups: Some(groups),
        facets: None,
    };

    opds_json_response(&feed)
}

async fn publications(
    State(state): State<AppState>,
    Query(q): Query<PageQuery>,
) -> Result<Response> {
    let paginated = if q.sort.as_deref() == Some("recent") {
        telegrab_fx::db::opds::fetch_recent(&state.db_pool, q.page).await?
    } else {
        telegrab_fx::db::opds::fetch_all(&state.db_pool, q.page).await?
    };
    let self_url = format!(
        "{}/opds/v2/publications.json?page={}",
        state.base_url, paginated.page
    );
    build_acquisition_feed(&state, paginated, "All Publications", &self_url).await
}

async fn group_by_tag(
    State(state): State<AppState>,
    Path(id): Path<i32>,
    Query(q): Query<PageQuery>,
) -> Result<Response> {
    let tag = telegrab_fx::db::tag::find_by_id(&state.db_pool, id).await?;
    let paginated = telegrab_fx::db::opds::fetch_by_tag(&state.db_pool, id, q.page).await?;
    let title = format!("Tag: {}", tag.name);
    let self_url = format!(
        "{}/opds/v2/group/tag/{}?page={}",
        state.base_url, id, paginated.page
    );
    build_acquisition_feed(&state, paginated, &title, &self_url).await
}

async fn search(State(state): State<AppState>, Query(q): Query<SearchQuery>) -> Result<Response> {
    let paginated = telegrab_fx::db::opds::search_albums(&state.db_pool, &q.q, q.page).await?;
    let title = format!("Search: {}", q.q);
    let self_url = format!(
        "{}/opds/v2/search.json?q={}&page={}",
        state.base_url, q.q, paginated.page
    );
    build_acquisition_feed(&state, paginated, &title, &self_url).await
}

async fn build_acquisition_feed(
    state: &AppState,
    paginated: PaginatedDocs,
    title: &str,
    self_url: &str,
) -> Result<Response> {
    let cache_key = format!("v2:{self_url}:{}", paginated.page);
    if let Some(json) = state
        .cache
        .get_versioned_json::<String>("opds", &cache_key)
        .await
    {
        let headers = [(header::CONTENT_TYPE, "application/opds+json; charset=utf-8")];
        return Ok((headers, json).into_response());
    }
    let entries = opds::resolve_entries(
        &state.db_pool,
        paginated.docs,
        &state.pic_dir,
        &state.base_url,
    )
    .await?;

    let publications: Vec<OpdsPublication> = entries.iter().map(build_publication).collect();

    let mut links = vec![OpdsLink {
        rel: "self".into(),
        href: self_url.into(),
        link_type: "application/opds+json".into(),
        title: None,
    }];

    // Pagination links
    let base = self_url.split('?').next().unwrap_or(self_url);
    if paginated.total_pages > 1 {
        links.push(OpdsLink {
            rel: "first".into(),
            href: format!("{}?page=1", base),
            link_type: "application/opds+json".into(),
            title: None,
        });
        if paginated.page > 1 {
            links.push(OpdsLink {
                rel: "previous".into(),
                href: format!("{}?page={}", base, paginated.page - 1),
                link_type: "application/opds+json".into(),
                title: None,
            });
        }
        if paginated.page < paginated.total_pages {
            links.push(OpdsLink {
                rel: "next".into(),
                href: format!("{}?page={}", base, paginated.page + 1),
                link_type: "application/opds+json".into(),
                title: None,
            });
        }
        links.push(OpdsLink {
            rel: "last".into(),
            href: format!("{}?page={}", base, paginated.total_pages),
            link_type: "application/opds+json".into(),
            title: None,
        });
    }

    let feed = OpdsFeed {
        metadata: FeedMetadata {
            title: title.into(),
            number_of_items: Some(paginated.total),
            items_per_page: Some(telegrab_fx::db::opds::PAGE_SIZE),
            current_page: Some(paginated.page),
            modified: now_iso(),
        },
        links,
        publications: Some(publications),
        groups: None,
        facets: None,
    };

    let json = serde_json::to_string(&feed)?;
    state
        .cache
        .set_versioned_json("opds", &cache_key, &json, Some(60))
        .await;
    let headers = [(header::CONTENT_TYPE, "application/opds+json; charset=utf-8")];
    Ok((headers, json).into_response())
}

// ── Publication builder ──────────────────────────────────

fn build_publication(entry: &ResolvedEntry) -> OpdsPublication {
    let album = &entry.album;
    let title = album
        .title
        .as_deref()
        .unwrap_or(album.page_title.as_deref().unwrap_or("Untitled"));

    let mut authors = Vec::new();
    if let Some(ref writer) = album.writer {
        authors.push(AuthorObj {
            name: writer.clone(),
        });
    }

    let publisher = album
        .publisher
        .as_ref()
        .map(|p| PublisherObj { name: p.clone() });

    let mut subjects: Vec<SubjectObj> = entry
        .tags
        .iter()
        .map(|t| SubjectObj {
            name: t.name.clone(),
            sort_as: None,
            links: None,
        })
        .collect();

    if subjects.is_empty()
        && let Some(ref genre) = album.genre
    {
        subjects.push(SubjectObj {
            name: genre.clone(),
            sort_as: None,
            links: None,
        });
    }

    let mut links = Vec::new();

    // PSE stream link
    let page_count = album.page_count.unwrap_or(0) as usize;
    if entry.cbz_download_url.is_some() && page_count > 0 {
        links.push(OpdsLink {
            rel: opds::PSE_STREAM_REL.into(),
            href: format!("/opds/v1/stream/{}?page={{pageNumber}}", album.id),
            link_type: "image/jpeg".into(),
            title: None,
        });
    }

    if let Some(ref cbz_url) = entry.cbz_download_url {
        links.push(OpdsLink {
            rel: "http://opds-spec.org/acquisition".into(),
            href: cbz_url.clone(),
            link_type: "application/vnd.comicbook+zip".into(),
            title: None,
        });
    }

    let mut images = Vec::new();
    if let Some(ref cover_url) = entry.cover_url {
        links.push(OpdsLink {
            rel: "http://opds-spec.org/cover".into(),
            href: cover_url.clone(),
            link_type: "image/jpeg".into(),
            title: None,
        });
        images.push(OpdsImage {
            href: cover_url.clone(),
            link_type: "image/jpeg".into(),
            width: None,
            height: None,
        });
    }

    OpdsPublication {
        metadata: PubMetadata {
            pub_type: Some("http://schema.org/ComicStory".into()),
            title: title.into(),
            identifier: format!("urn:telegrab:album:{}", album.id),
            author: if authors.is_empty() {
                None
            } else {
                Some(authors)
            },
            publisher,
            language: album.language.clone(),
            description: album.summary.clone(),
            published: album.page_date.map(iso_or_now),
            modified: Some(iso_or_now(album.updated_at)),
            number_of_pages: album.page_count.map(|n| n as u32),
            subject: if subjects.is_empty() {
                None
            } else {
                Some(subjects)
            },
        },
        links,
        images: if images.is_empty() {
            None
        } else {
            Some(images)
        },
    }
}

// ── JSON helpers ─────────────────────────────────────────

fn opds_json_response(feed: &OpdsFeed) -> Result<Response> {
    let json = serde_json::to_string(feed)?;
    let headers = [(header::CONTENT_TYPE, "application/opds+json; charset=utf-8")];
    Ok((headers, json).into_response())
}

fn now_iso() -> String {
    iso_or_now(OffsetDateTime::now_utc())
}

fn iso_or_now(dt: OffsetDateTime) -> String {
    dt.format(&time::format_description::well_known::Rfc3339)
        .unwrap_or_else(|_| String::from("1970-01-01T00:00:00Z"))
}
// ── Note: OPDS 2.0 JSON DTOs are now in telegrab_model::dto::opds ──
