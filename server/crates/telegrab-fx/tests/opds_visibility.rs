mod common;

use common::TestDb;

async fn insert_album(db: &TestDb, url: &str, title: &str, status: i16) -> i32 {
    sqlx::query_scalar(
        "INSERT INTO album (url, title, page_title, status) VALUES ($1, $2, $3, $4) RETURNING id",
    )
    .bind(url)
    .bind(title)
    .bind(title)
    .bind(status)
    .fetch_one(&db.pool)
    .await
    .unwrap()
}

#[tokio::test]
#[ignore]
async fn opds_feeds_only_include_complete_albums() {
    let db = TestDb::setup().await;
    insert_album(&db, "https://telegra.ph/a0", "Match status 0", 0).await;
    insert_album(&db, "https://telegra.ph/a1", "Match status 1", 1).await;
    let hidden_archived = insert_album(&db, "https://telegra.ph/a2", "Match status 2", 2).await;
    let archived = insert_album(&db, "https://telegra.ph/a3", "Match status 3", 3).await;

    let all = telegrab_fx::db::opds::fetch_all(&db.pool, 1).await.unwrap();
    assert_eq!(all.total, 2);
    let mut ids: Vec<i32> = all.docs.iter().map(|a| a.id).collect();
    ids.sort();
    assert_eq!(ids, vec![hidden_archived, archived]);

    let recent = telegrab_fx::db::opds::fetch_recent(&db.pool, 1)
        .await
        .unwrap();
    assert_eq!(recent.total, 2);
    assert!(recent.docs.iter().all(|a| a.status >= 2));

    let searched = telegrab_fx::db::opds::search_albums(&db.pool, "Match", 1)
        .await
        .unwrap();
    assert_eq!(searched.total, 2);
    let mut search_ids: Vec<i32> = searched.docs.iter().map(|a| a.id).collect();
    search_ids.sort();
    assert_eq!(search_ids, vec![hidden_archived, archived]);

    db.finish().await;
}

#[tokio::test]
#[ignore]
async fn opds_fetch_by_tag_filters_incomplete_albums() {
    let db = TestDb::setup().await;
    let visible = insert_album(&db, "https://telegra.ph/tag-visible", "Visible", 3).await;
    let hidden = insert_album(&db, "https://telegra.ph/tag-hidden", "Hidden", 1).await;
    let tag_id: i32 = sqlx::query_scalar("INSERT INTO tag (name) VALUES ($1) RETURNING id")
        .bind("opds-test")
        .fetch_one(&db.pool)
        .await
        .unwrap();
    for album_id in [visible, hidden] {
        sqlx::query("INSERT INTO album_tag (album_id, tag_id) VALUES ($1, $2)")
            .bind(album_id)
            .bind(tag_id)
            .execute(&db.pool)
            .await
            .unwrap();
    }

    let page = telegrab_fx::db::opds::fetch_by_tag(&db.pool, tag_id, 1)
        .await
        .unwrap();
    assert_eq!(page.total, 1);
    assert_eq!(page.docs.len(), 1);
    assert_eq!(page.docs[0].id, visible);

    db.finish().await;
}
