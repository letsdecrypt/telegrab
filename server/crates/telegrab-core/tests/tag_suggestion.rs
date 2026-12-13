//! Tag suggestion tests — extracting authors/circles/sources etc. from
//! galley-style page titles.

use telegrab_core::service::tag_suggestion::extract;

fn categories(title: &str) -> Vec<(&'static str, String)> {
    extract(title)
        .into_iter()
        .map(|t| (t.category.as_str(), t.name))
        .collect()
}

#[test]
fn extracts_author_circle_source_and_event() {
    let tags = categories("(C95) [DOLL PLAY (黒巣ガタリ)] title work (Fate/Grand Order)");
    assert!(tags.contains(&("EVENT", "C95".to_string())));
    assert!(tags.contains(&("CIRCLE", "DOLL PLAY".to_string())));
    // author keeps the full bracket content as-is (circle is split out above)
    assert!(tags.contains(&("AUTHOR", "DOLL PLAY (黒巣ガタリ)".to_string())));
    assert!(tags.contains(&("SOURCE", "Fate/Grand Order".to_string())));
}

#[test]
fn extracts_magazine() {
    let tags = categories("(COMIC 快楽天 2019年3月号) [Author] title");
    assert!(tags.contains(&("MAGAZINE", "COMIC 快楽天".to_string())));
}

#[test]
fn extracts_language_and_edition_marks() {
    let tags = categories("[Author] title [中国翻訳] [DL版]");
    assert!(tags.contains(&("LANGUAGE", "中国翻訳".to_string())));
    assert!(tags.contains(&("EDITION", "DL版".to_string())));
}

#[test]
fn author_without_circle_is_still_an_author() {
    let tags = categories("[単独作者] title");
    assert!(tags.contains(&("AUTHOR", "単独作者".to_string())));
}

#[test]
fn duplicate_tags_are_deduped() {
    let tags = categories("[A (A)] [A (A)] title");
    let author_count = tags.iter().filter(|(cat, _)| *cat == "AUTHOR").count();
    assert_eq!(author_count, 1);
}
