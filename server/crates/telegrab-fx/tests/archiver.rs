//! Archiver tests: pack a fake album dir into CBZ and read it back.

use std::io::{Read, Write};
use telegrab_fx::archive::archive_to_cbz;
use telegrab_model::entity::album::Album;
use time::OffsetDateTime;

fn sample_doc() -> Album {
    Album {
        id: 1,
        cbz_id: None,
        status: 3,
        url: "https://telegra.ph/sample-01-01".to_string(),
        page_title: Some("Page Title".to_string()),
        page_date: Some(OffsetDateTime::from_unix_timestamp(1_546_300_800).unwrap()),
        title: Some("Real Title".to_string()),
        series: None,
        number: None,
        count: None,
        volume: None,
        summary: None,
        notes: None,
        year: None,
        month: None,
        day: None,
        writer: Some("Author Name".to_string()),
        penciller: None,
        inker: None,
        colorist: None,
        letterer: None,
        cover_artist: None,
        editor: None,
        publisher: None,
        imprint: None,
        genre: None,
        tags: None,
        web: None,
        page_count: None,
        language: None,
        format: None,
        black_and_white: None,
        characters: None,
        teams: None,
        locations: None,
        scan_information: None,
        story_arc: None,
        series_group: None,
        age_rating: None,
        community_rating: None,
        critical_rating: None,
        created_at: OffsetDateTime::UNIX_EPOCH,
        updated_at: OffsetDateTime::UNIX_EPOCH,
    }
}

#[tokio::test]
async fn packs_comicinfo_and_pages_in_order() {
    let tmp = tempfile::tempdir().unwrap();
    let pic_dir = tmp.path().join("pics");
    let cbz_dir = tmp.path().join("cbz");
    std::fs::create_dir_all(&pic_dir).unwrap();

    for i in 0..3 {
        let mut f = std::fs::File::create(pic_dir.join(format!("{i:03}.jpg"))).unwrap();
        f.write_all(b"fakejpeg").unwrap();
    }

    let album = sample_doc();
    let result = archive_to_cbz(&album, &pic_dir, &cbz_dir, 3).await.unwrap();

    // filename derives from writer + title
    assert_eq!(result.cbz_filename, "[Author Name]Real Title.cbz");
    assert_eq!(result.file_count, 4); // 3 pages + ComicInfo.xml
    assert!(result.cbz_path.exists());

    // read back and verify contents
    let file = std::fs::File::open(&result.cbz_path).unwrap();
    let mut zip = zip::ZipArchive::new(file).unwrap();
    let names: Vec<String> = zip.file_names().map(str::to_string).collect();
    assert!(names.contains(&"ComicInfo.xml".to_string()));
    for i in 0..3 {
        assert!(names.contains(&format!("{i:03}.jpg")));
    }

    let mut xml = String::new();
    zip.by_name("ComicInfo.xml")
        .unwrap()
        .read_to_string(&mut xml)
        .unwrap();
    assert!(xml.starts_with("<?xml version=\"1.0\""), "xml decl present");
    assert!(xml.contains("Author Name"), "writer in ComicInfo");
    assert!(xml.contains("Real Title"), "title in ComicInfo");
}

#[tokio::test]
async fn empty_pic_dir_still_writes_comicinfo() {
    let tmp = tempfile::tempdir().unwrap();
    let pic_dir = tmp.path().join("pics");
    let cbz_dir = tmp.path().join("cbz");
    std::fs::create_dir_all(&pic_dir).unwrap();

    let album = sample_doc();
    let result = archive_to_cbz(&album, &pic_dir, &cbz_dir, 0).await.unwrap();
    assert_eq!(result.file_count, 1); // only ComicInfo.xml
}

#[tokio::test]
async fn missing_pic_dir_returns_error() {
    let tmp = tempfile::tempdir().unwrap();
    let album = sample_doc();
    let result = archive_to_cbz(&album, &tmp.path().join("nope"), &tmp.path().join("cbz"), 3).await;
    assert!(result.is_err());
}
