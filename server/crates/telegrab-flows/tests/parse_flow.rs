use telegrab_flows::parse_flow::plan_parsed_album;
use telegrab_model::entity::album::TelegraphPost;

#[test]
fn plan_parsed_album_extracts_fields_without_io() {
    let post = TelegraphPost {
        url: "https://telegra.ph/demo-01-01".into(),
        title: "Demo".into(),
        date: Some("2020-01-02T03:04:05Z".into()),
        image_urls: vec![
            "https://telegra.ph/file/a.jpg".into(),
            "https://telegra.ph/file/b.jpg".into(),
        ],
    };
    let plan = plan_parsed_album(post);
    assert_eq!(plan.title, "Demo");
    assert_eq!(plan.page_count, 2);
    assert_eq!(plan.web, "https://telegra.ph/demo-01-01");
    assert!(plan.page_date.is_some());
    assert_eq!(plan.image_urls.len(), 2);
}

#[test]
fn plan_parsed_album_handles_missing_or_bad_date() {
    let post = TelegraphPost {
        url: "https://telegra.ph/x".into(),
        title: "X".into(),
        date: Some("not-a-date".into()),
        image_urls: vec![],
    };
    assert!(plan_parsed_album(post).page_date.is_none());
}
