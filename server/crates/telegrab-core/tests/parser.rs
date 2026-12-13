//! Parser tests against a saved telegra.ph page sample (no network).

use telegrab_core::fetch::parse_telegraph_html;

const SAMPLE_HTML: &str = r#"
<!doctype html>
<html>
<head><title>Sample page</title></head>
<body>
    <article>
        <h1>(C95) [Some Circle (Author Name)] Sample Title (Original Work)</h1>
        <time datetime="2019-01-01T00:00:00Z">January 1, 2019</time>
        <img src="/file/aaaaaaaaaaaaaaaaa.jpg">
        <img src="/file/bbbbbbbbbbbbbbbbb.jpg">
        <img src="/file/aaaaaaaaaaaaaaaaa.jpg">
        <img src="https://telegra.ph/file/ccccccccccccccccc.jpg">
        <img src="data:image/png;base64,xxx">
    </article>
</body>
</html>
"#;

#[test]
fn parses_title() {
    let post = parse_telegraph_html(SAMPLE_HTML, "https://telegra.ph/sample-01-01");
    assert_eq!(
        post.title,
        "(C95) [Some Circle (Author Name)] Sample Title (Original Work)"
    );
}

#[test]
fn prefers_datetime_attribute_over_text() {
    let post = parse_telegraph_html(SAMPLE_HTML, "https://telegra.ph/sample-01-01");
    assert_eq!(post.date.as_deref(), Some("2019-01-01T00:00:00Z"));
}

#[test]
fn collects_absolute_and_site_relative_image_urls() {
    let post = parse_telegraph_html(SAMPLE_HTML, "https://telegra.ph/sample-01-01");
    assert_eq!(
        post.image_urls,
        vec![
            "https://telegra.ph/file/aaaaaaaaaaaaaaaaa.jpg",
            "https://telegra.ph/file/bbbbbbbbbbbbbbbbb.jpg",
            // duplicate url deduped
            "https://telegra.ph/file/ccccccccccccccccc.jpg",
        ]
    );
}

#[test]
fn ignores_non_http_and_relative_img_srcs() {
    let html = r#"<img src="foo/bar.jpg"><img src="data:image/png;base64,zzz">"#;
    let post = parse_telegraph_html(html, "https://telegra.ph/none");
    assert!(post.image_urls.is_empty());
}

#[test]
fn missing_title_and_date_default_to_empty() {
    let html = r#"<p>no title no time</p>"#;
    let post = parse_telegraph_html(html, "https://telegra.ph/none");
    assert_eq!(post.title, "");
    assert_eq!(post.date, None);
}
