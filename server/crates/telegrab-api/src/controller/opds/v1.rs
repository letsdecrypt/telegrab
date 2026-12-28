//! OPDS 1.2 — Atom/XML feeds for e-reader compatibility (KOReader, etc.)

use crate::Result;
use crate::state::AppState;
use axum::Router;
use axum::extract::{Path, Query, State};
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Redirect, Response};
use axum::routing::get;
use quick_xml::Writer;
use quick_xml::events::{BytesDecl, BytesEnd, BytesStart, BytesText, Event};
use serde::Deserialize;
use std::io::Cursor;
use telegrab_fx::db::opds::PaginatedDocs;
use telegrab_fx::opds::{self, ResolvedEntry};
use time::OffsetDateTime;

pub fn routers() -> Router<AppState> {
    Router::new()
        .route("/root.xml", get(root_nav))
        .route("/tags.xml", get(tags_nav))
        .route("/acquisition/all.xml", get(acquisition_all))
        .route("/acquisition/recent.xml", get(acquisition_recent))
        .route("/acquisition/tag/{id}", get(acquisition_by_tag))
        .route("/search.xml", get(search))
        .route("/opensearch.xml", get(opensearch_descriptor))
        .route("/cover/{album_id}", get(cover_image))
        .route("/stream/{album_id}", get(stream_page))
}

#[derive(Deserialize)]
struct PageQuery {
    #[serde(default = "default_page")]
    page: u32,
}

fn default_page() -> u32 {
    1
}

// ── Handlers ─────────────────────────────────────────────

async fn root_nav(State(state): State<AppState>) -> Result<Response> {
    let mut buf = Vec::new();
    {
        let mut w = Writer::new_with_indent(Cursor::new(&mut buf), b' ', 2);
        let base = &state.base_url;

        write_xml_decl(&mut w);
        let mut feed = feed_start("navigation");
        feed.push_attribute(("xmlns:dc", "http://purl.org/dc/terms/"));
        w.write_event(Event::Start(feed))?;
        simple_el(&mut w, "title", "Telegrab Library");
        simple_el(&mut w, "id", "urn:telegrab:nav:root");
        simple_el(&mut w, "updated", &now_iso());
        write_self_link(&mut w, &format!("{}/opds/v1/root.xml", base), "navigation");

        let all_url = format!("{}/opds/v1/acquisition/all.xml", base);
        nav_entry(
            &mut w,
            "All Comics",
            "Browse all available comics",
            &all_url,
            "acquisition",
        );
        let recent_url = format!("{}/opds/v1/acquisition/recent.xml", base);
        nav_entry(
            &mut w,
            "Recently Added",
            "Most recently added comics",
            &recent_url,
            "acquisition",
        );
        let tags_url = format!("{}/opds/v1/tags.xml", base);
        nav_entry(
            &mut w,
            "Browse by Tag",
            "All tags in the library, grouped for browsing",
            &tags_url,
            "navigation",
        );

        let mut search_link = BytesStart::new("link");
        search_link.push_attribute(("rel", "search"));
        let search_href = format!("{}/opds/v1/search.xml?q={{searchTerms}}", base);
        search_link.push_attribute(("href", search_href.as_str()));
        search_link.push_attribute(("type", "application/atom+xml"));
        w.write_event(Event::Empty(search_link))?;

        w.write_event(Event::End(BytesEnd::new("feed")))?;
    }
    Ok(xml_response(buf))
}

async fn tags_nav(State(state): State<AppState>) -> Result<Response> {
    let mut buf = Vec::new();
    {
        let mut w = Writer::new_with_indent(Cursor::new(&mut buf), b' ', 2);
        let base = &state.base_url;

        write_xml_decl(&mut w);
        let mut feed = feed_start("navigation");
        feed.push_attribute(("xmlns:dc", "http://purl.org/dc/terms/"));
        w.write_event(Event::Start(feed))?;
        simple_el(&mut w, "title", "Browse by Tag");
        simple_el(&mut w, "id", "urn:telegrab:nav:tags");
        simple_el(&mut w, "updated", &now_iso());
        write_self_link(&mut w, &format!("{}/opds/v1/tags.xml", base), "navigation");
        write_rel_link(
            &mut w,
            "start",
            &format!("{}/opds/v1/root.xml", base),
            "application/atom+xml;profile=opds-catalog;kind=navigation",
        );

        let tags = telegrab_fx::db::opds::fetch_all_tags_with_counts(&state.db_pool).await?;
        for tag in tags {
            let tag_url = format!("{}/opds/v1/acquisition/tag/{}", base, tag.id);
            let content = format!(
                "{} comic{}",
                tag.album_count,
                if tag.album_count == 1 { "" } else { "s" }
            );
            nav_entry(&mut w, &tag.name, &content, &tag_url, "acquisition");
        }

        w.write_event(Event::End(BytesEnd::new("feed")))?;
    }
    Ok(xml_response(buf))
}

async fn acquisition_all(
    State(state): State<AppState>,
    Query(q): Query<PageQuery>,
) -> Result<Response> {
    let paginated = telegrab_fx::db::opds::fetch_all(&state.db_pool, q.page).await?;
    let self_url = format!("{}/opds/v1/acquisition/all.xml", state.base_url);
    acquisition_feed(
        &state,
        paginated,
        "All Comics",
        "urn:telegrab:acq:all",
        &self_url,
    )
    .await
}

async fn acquisition_recent(
    State(state): State<AppState>,
    Query(q): Query<PageQuery>,
) -> Result<Response> {
    let paginated = telegrab_fx::db::opds::fetch_recent(&state.db_pool, q.page).await?;
    let self_url = format!("{}/opds/v1/acquisition/recent.xml", state.base_url);
    acquisition_feed(
        &state,
        paginated,
        "Recently Added",
        "urn:telegrab:acq:recent",
        &self_url,
    )
    .await
}

async fn acquisition_by_tag(
    State(state): State<AppState>,
    Path(id): Path<i32>,
    Query(q): Query<PageQuery>,
) -> Result<Response> {
    let tag = telegrab_fx::db::tag::find_by_id(&state.db_pool, id).await?;
    let paginated = telegrab_fx::db::opds::fetch_by_tag(&state.db_pool, id, q.page).await?;
    let title = format!("Tag: {}", tag.name);
    let self_url = format!("{}/opds/v1/acquisition/tag/{}", state.base_url, id);
    let feed_id = format!("urn:telegrab:acq:tag:{}", id);
    acquisition_feed(&state, paginated, &title, &feed_id, &self_url).await
}

async fn search(State(state): State<AppState>, Query(q): Query<SearchQuery>) -> Result<Response> {
    let paginated = telegrab_fx::db::opds::search_albums(&state.db_pool, &q.q, q.page).await?;
    let title = format!("Search: {}", q.q);
    let self_url = format!("{}/opds/v1/search.xml?q={}", state.base_url, q.q);
    acquisition_feed(&state, paginated, &title, "urn:telegrab:search", &self_url).await
}

#[derive(Deserialize)]
struct SearchQuery {
    q: String,
    #[serde(default = "default_page")]
    page: u32,
}

async fn cover_image(
    State(state): State<AppState>,
    Path(album_id): Path<i32>,
) -> impl IntoResponse {
    let album = match telegrab_fx::db::album::find_album_by_id(&state.db_pool, album_id).await {
        Ok(d) => d,
        Err(_) => return (StatusCode::NOT_FOUND, "Album not found").into_response(),
    };
    match opds::resolve_cover_url_for_doc(&state.db_pool, &album, &state.pic_dir, &state.base_url)
        .await
    {
        Some(url) => Redirect::to(&url).into_response(),
        None => (StatusCode::NOT_FOUND, "Cover not found").into_response(),
    }
}

// ── OpenSearch Descriptor ────────────────────────────────

async fn opensearch_descriptor(State(state): State<AppState>) -> Result<Response> {
    let base = &state.base_url;
    let xml = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">
  <ShortName>Telegrab Library</ShortName>
  <Description>Search comics by title or author</Description>
  <Url type="application/atom+xml;profile=opds-catalog;kind=acquisition"
       template="{base}/opds/v1/search.xml?q={{searchTerms}}&amp;page={{startPage?}}"/>
  <Language>*</Language>
  <InputEncoding>UTF-8</InputEncoding>
</OpenSearchDescription>"#
    );
    let headers = [(
        header::CONTENT_TYPE,
        "application/opensearchdescription+xml; charset=utf-8",
    )];
    Ok((headers, xml).into_response())
}

// ── PSE Page Stream ──────────────────────────────────────

#[derive(Deserialize)]
struct StreamQuery {
    #[serde(default)]
    page: usize,
}

async fn stream_page(
    State(state): State<AppState>,
    Path(album_id): Path<i32>,
    Query(q): Query<StreamQuery>,
) -> impl IntoResponse {
    let cbz = match telegrab_fx::db::cbz::find_cbz_by_album_id(&state.db_pool, album_id).await {
        Ok(Some(cbz)) => cbz,
        _ => return (StatusCode::NOT_FOUND, "CBZ not found").into_response(),
    };
    let disk_path = format!("{}/{}", state.cbz_dir.as_ref(), cbz.path);
    match opds::stream_page_image(&disk_path, q.page) {
        Ok(page) => {
            let headers = [
                (header::CONTENT_TYPE, page.mime_type),
                (header::CACHE_CONTROL, "public, max-age=31536000".into()),
            ];
            (headers, page.data).into_response()
        }
        Err(e) => {
            tracing::warn!("Stream page failed for album {}: {}", album_id, e);
            (StatusCode::NOT_FOUND, e).into_response()
        }
    }
}

// ── Feed builder ─────────────────────────────────────────

async fn acquisition_feed(
    state: &AppState,
    paginated: PaginatedDocs,
    title: &str,
    id: &str,
    self_url: &str,
) -> Result<Response> {
    let cache_key = format!("v1:{self_url}:{}", paginated.page);
    if let Some(xml) = state
        .cache
        .get_versioned_json::<String>("opds", &cache_key)
        .await
    {
        return Ok(xml_response(xml.into_bytes()));
    }
    let mut buf = Vec::new();
    {
        let mut w = Writer::new_with_indent(Cursor::new(&mut buf), b' ', 2);

        write_xml_decl(&mut w);
        let mut feed = feed_start("acquisition");
        feed.push_attribute(("xmlns:dc", "http://purl.org/dc/terms/"));
        w.write_event(Event::Start(feed))?;
        simple_el(&mut w, "title", title);
        simple_el(&mut w, "id", id);
        simple_el(&mut w, "updated", &now_iso());
        write_self_link(&mut w, self_url, "acquisition");

        write_pagination_links(&mut w, self_url, paginated.page, paginated.total_pages);

        let entries = opds::resolve_entries(
            &state.db_pool,
            paginated.docs,
            &state.pic_dir,
            &state.base_url,
        )
        .await?;
        for entry in entries {
            write_acquisition_entry(&mut w, &entry);
        }

        w.write_event(Event::End(BytesEnd::new("feed")))?;
    }
    let body = String::from_utf8(buf.clone()).unwrap_or_default();
    state
        .cache
        .set_versioned_json("opds", &cache_key, &body, Some(60))
        .await;
    Ok(xml_response(buf))
}

// ── XML helpers ──────────────────────────────────────────
// Writer<Cursor<&mut Vec<u8>>> always succeeds; errors are io::Error which never
// occurs writing to Vec<u8>. We use .ok() for infallible writes, and
// std::io::Result for the few places we want to propagate.

fn write_xml_decl(w: &mut Writer<Cursor<&mut Vec<u8>>>) {
    w.write_event(Event::Decl(BytesDecl::new("1.0", Some("UTF-8"), None)))
        .ok();
}

fn feed_start(_kind: &str) -> BytesStart<'static> {
    let mut feed = BytesStart::new("feed");
    feed.push_attribute(("xmlns", "http://www.w3.org/2005/Atom"));
    feed.push_attribute(("xmlns:opds", "http://opds-spec.org/2010/catalog"));
    feed.push_attribute(("xmlns:pse", opds::PSE_NS));
    feed
}

fn simple_el(w: &mut Writer<Cursor<&mut Vec<u8>>>, tag: &str, text: &str) {
    w.write_event(Event::Start(BytesStart::new(tag))).ok();
    w.write_event(Event::Text(BytesText::new(text))).ok();
    w.write_event(Event::End(BytesEnd::new(tag))).ok();
}

fn write_self_link(w: &mut Writer<Cursor<&mut Vec<u8>>>, href: &str, kind: &str) {
    let href_str: &str = href;
    let mut link = BytesStart::new("link");
    link.push_attribute(("rel", "self"));
    link.push_attribute(("href", href_str));
    let type_val = format!("application/atom+xml;profile=opds-catalog;kind={}", kind);
    link.push_attribute(("type", type_val.as_str()));
    w.write_event(Event::Empty(link)).ok();
}

fn nav_entry(
    w: &mut Writer<Cursor<&mut Vec<u8>>>,
    title: &str,
    content: &str,
    href: &str,
    kind: &str,
) {
    w.write_event(Event::Start(BytesStart::new("entry"))).ok();
    simple_el(w, "title", title);
    let eid = format!(
        "urn:telegrab:nav:{}",
        title.to_lowercase().replace(' ', "-")
    );
    simple_el(w, "id", &eid);
    simple_el(w, "updated", &now_iso());
    w.write_event(Event::Start(BytesStart::new("content"))).ok();
    w.write_event(Event::Text(BytesText::new(content))).ok();
    w.write_event(Event::End(BytesEnd::new("content"))).ok();
    let type_val = format!("application/atom+xml;profile=opds-catalog;kind={}", kind);
    write_rel_link(w, "subsection", href, &type_val);
    w.write_event(Event::End(BytesEnd::new("entry"))).ok();
}

fn write_rel_link(w: &mut Writer<Cursor<&mut Vec<u8>>>, rel: &str, href: &str, link_type: &str) {
    let mut link = BytesStart::new("link");
    link.push_attribute(("rel", rel));
    link.push_attribute(("href", href));
    link.push_attribute(("type", link_type));
    w.write_event(Event::Empty(link)).ok();
}

fn write_pagination_links(
    w: &mut Writer<Cursor<&mut Vec<u8>>>,
    href_base: &str,
    page: u32,
    total_pages: u32,
) {
    if total_pages <= 1 {
        return;
    }
    let base = href_base.split('?').next().unwrap_or(href_base);
    let t = "application/atom+xml;profile=opds-catalog;kind=acquisition";
    let first = format!("{}?page=1", base);
    write_rel_link(w, "first", &first, t);
    if page > 1 {
        let prev = format!("{}?page={}", base, page - 1);
        write_rel_link(w, "previous", &prev, t);
    }
    if page < total_pages {
        let next = format!("{}?page={}", base, page + 1);
        write_rel_link(w, "next", &next, t);
    }
    let last = format!("{}?page={}", base, total_pages);
    write_rel_link(w, "last", &last, t);
}

fn write_acquisition_entry(w: &mut Writer<Cursor<&mut Vec<u8>>>, entry: &ResolvedEntry) {
    let album = &entry.album;
    w.write_event(Event::Start(BytesStart::new("entry"))).ok();

    let title = album
        .title
        .as_deref()
        .unwrap_or(album.page_title.as_deref().unwrap_or("Untitled"));
    simple_el(w, "title", title);
    let eid = format!("urn:telegrab:album:{}", album.id);
    simple_el(w, "id", &eid);
    simple_el(w, "updated", &iso_or_now(album.updated_at));

    if let Some(ref writer_name) = album.writer {
        w.write_event(Event::Start(BytesStart::new("author"))).ok();
        simple_el(w, "name", writer_name);
        w.write_event(Event::End(BytesEnd::new("author"))).ok();
    }

    if let Some(ref summary) = album.summary {
        simple_el(w, "summary", summary);
    }

    if let Some(ref publisher) = album.publisher {
        simple_el(w, "publisher", publisher);
    }

    if let Some(ref lang) = album.language {
        w.write_event(Event::Start(BytesStart::new("language")))
            .ok();
        w.write_event(Event::Text(BytesText::new(lang))).ok();
        w.write_event(Event::End(BytesEnd::new("language"))).ok();
    }

    for tag in &entry.tags {
        let mut cat = BytesStart::new("category");
        cat.push_attribute(("term", tag.name.as_str()));
        cat.push_attribute(("label", tag.name.as_str()));
        w.write_event(Event::Empty(cat)).ok();
    }

    if let Some(pd) = album.page_date {
        simple_el(w, "published", &iso_or_now(pd));
    }

    // PSE stream link (before acquisition link per spec convention)
    let page_count = entry.album.page_count.unwrap_or(0) as usize;
    if entry.cbz_download_url.is_some() && page_count > 0 {
        let mut pse_link = BytesStart::new("link");
        pse_link.push_attribute(("rel", opds::PSE_STREAM_REL));
        pse_link.push_attribute(("type", "image/jpeg"));
        let count_str = page_count.to_string();
        pse_link.push_attribute(("count", count_str.as_str()));
        let stream_url = format!("/opds/v1/stream/{}?page={{pageNumber}}", entry.album.id);
        pse_link.push_attribute(("href", stream_url.as_str()));
        w.write_event(Event::Empty(pse_link)).ok();
    }

    if let Some(ref cbz_url) = entry.cbz_download_url {
        let mut link = BytesStart::new("link");
        link.push_attribute(("rel", "http://opds-spec.org/acquisition"));
        link.push_attribute(("href", cbz_url.as_str()));
        link.push_attribute(("type", "application/vnd.comicbook+zip"));
        w.write_event(Event::Empty(link)).ok();
    }

    if let Some(ref cover_url) = entry.cover_url {
        let mut img_link = BytesStart::new("link");
        img_link.push_attribute(("rel", "http://opds-spec.org/image"));
        img_link.push_attribute(("href", cover_url.as_str()));
        img_link.push_attribute(("type", "image/jpeg"));
        w.write_event(Event::Empty(img_link)).ok();

        let mut thumb_link = BytesStart::new("link");
        thumb_link.push_attribute(("rel", "http://opds-spec.org/image/thumbnail"));
        thumb_link.push_attribute(("href", cover_url.as_str()));
        thumb_link.push_attribute(("type", "image/jpeg"));
        w.write_event(Event::Empty(thumb_link)).ok();
    }

    w.write_event(Event::End(BytesEnd::new("entry"))).ok();
}

fn now_iso() -> String {
    iso_or_now(OffsetDateTime::now_utc())
}

fn iso_or_now(dt: OffsetDateTime) -> String {
    dt.format(&time::format_description::well_known::Rfc3339)
        .unwrap_or_else(|_| String::from("1970-01-01T00:00:00Z"))
}

fn xml_response(buf: Vec<u8>) -> Response {
    let headers = [(header::CONTENT_TYPE, "application/atom+xml; charset=utf-8")];
    let body = String::from_utf8(buf).unwrap_or_default();
    (headers, body).into_response()
}
