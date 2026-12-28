mod common;

use common::TestDb;

#[tokio::test]
#[ignore]
async fn all_migrations_apply_and_core_tables_exist() {
    let db = TestDb::setup().await;

    let tables: Vec<String> = sqlx::query_scalar(
        "SELECT table_name FROM information_schema.tables
         WHERE table_schema = 'public' ORDER BY table_name",
    )
    .fetch_all(&db.pool)
    .await
    .unwrap();
    assert!(
        !tables.iter().any(|t| t == "doc"),
        "old doc table should be renamed to album"
    );
    for expected in ["cbz", "album", "pic", "tag", "album_tag", "task"] {
        assert!(
            tables.iter().any(|t| t == expected),
            "missing table {expected}; got {tables:?}"
        );
    }

    db.finish().await;
}

#[tokio::test]
#[ignore]
async fn album_pic_cbz_relations_cascade_and_set_null() {
    let db = TestDb::setup().await;

    let album_id: i32 = sqlx::query_scalar("INSERT INTO album (url) VALUES ($1) RETURNING id")
        .bind("https://telegra.ph/migration-test")
        .fetch_one(&db.pool)
        .await
        .unwrap();
    sqlx::query("INSERT INTO pic (album_id, url, seq) VALUES ($1, $2, $3)")
        .bind(album_id)
        .bind("https://telegra.ph/migration-test/1.jpg")
        .bind(0)
        .execute(&db.pool)
        .await
        .unwrap();
    sqlx::query("INSERT INTO cbz (album_id, path) VALUES ($1, $2)")
        .bind(album_id)
        .bind("migration-test.cbz")
        .execute(&db.pool)
        .await
        .unwrap();

    sqlx::query("DELETE FROM album WHERE id = $1")
        .bind(album_id)
        .execute(&db.pool)
        .await
        .unwrap();

    let pic_count: i64 = sqlx::query_scalar("SELECT count(*) FROM pic WHERE album_id = $1")
        .bind(album_id)
        .fetch_one(&db.pool)
        .await
        .unwrap();
    assert_eq!(pic_count, 0, "pic rows should cascade delete with album");

    let cbz_album_id: Option<i32> = sqlx::query_scalar("SELECT album_id FROM cbz WHERE path = $1")
        .bind("migration-test.cbz")
        .fetch_one(&db.pool)
        .await
        .unwrap();
    assert_eq!(
        cbz_album_id, None,
        "cbz.album_id should be SET NULL on album delete"
    );

    db.finish().await;
}
