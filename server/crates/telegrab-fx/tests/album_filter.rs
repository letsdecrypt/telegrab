mod common;

use common::TestDb;
use telegrab_domain::pagination::{PageWindow, SortColumn, SortDirection, SortSpec};
use telegrab_model::dto::album::AlbumFilter;

#[tokio::test]
#[ignore]
async fn filtered_album_listing_sorts_and_paginates() {
    let db = TestDb::setup().await;
    for (url, title, status) in [
        ("https://telegra.ph/one", "B title", 0),
        ("https://telegra.ph/two", "A title", 2),
        ("https://telegra.ph/three", "C title", 3),
    ] {
        sqlx::query("INSERT INTO album (url, title, status) VALUES ($1, $2, $3)")
            .bind(url)
            .bind(title)
            .bind(status)
            .execute(&db.pool)
            .await
            .unwrap();
    }

    let filter = AlbumFilter::default();
    let sort = SortSpec {
        column: SortColumn::Title,
        direction: SortDirection::Asc,
    };
    let page = telegrab_fx::db::album::find_albums_filtered(
        &db.pool,
        &filter,
        &sort,
        PageWindow {
            limit: 2,
            offset: 0,
        }
        .limit,
        PageWindow {
            limit: 2,
            offset: 0,
        }
        .offset,
    )
    .await
    .unwrap();
    let titles: Vec<Option<&str>> = page.iter().map(|a| a.title.as_deref()).collect();
    assert_eq!(titles, vec![Some("A title"), Some("B title")]);

    let filter_status = AlbumFilter {
        status: Some(2),
        ..Default::default()
    };
    assert_eq!(
        telegrab_fx::db::album::count_albums_filtered(&db.pool, &filter_status)
            .await
            .unwrap(),
        1
    );
    let status_page =
        telegrab_fx::db::album::find_albums_filtered(&db.pool, &filter_status, &sort, 20, 0)
            .await
            .unwrap();
    assert_eq!(status_page.len(), 1);
    assert_eq!(status_page[0].status, 2);

    db.finish().await;
}
