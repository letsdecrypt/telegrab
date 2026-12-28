use telegrab_fx::cache::{CacheClient, CacheSettings, CacheStatus};

#[tokio::test]
#[ignore]
async fn garnet_cache_roundtrip_and_version_bump() {
    let Ok(url) = std::env::var("TELEGRAB_TEST_REDIS_URL") else {
        return; // optional integration test: skip when Garnet/Redis is not configured
    };
    let settings = CacheSettings {
        url,
        key_prefix: format!("telegrab_test_{}", std::process::id()),
        ..Default::default()
    };
    let cache = CacheClient::new(settings).await;
    assert_eq!(cache.status(), CacheStatus::Connected);

    cache
        .set_versioned_json("albums", "probe", &"v1".to_string(), Some(60))
        .await;
    assert_eq!(
        cache.get_versioned_json::<String>("albums", "probe").await,
        Some("v1".to_string())
    );

    cache.bump_versions(&["albums"]).await;
    assert_eq!(
        cache.get_versioned_json::<String>("albums", "probe").await,
        None
    );

    cache
        .set_versioned_json("albums", "probe", &"v2".to_string(), Some(60))
        .await;
    assert_eq!(
        cache.get_versioned_json::<String>("albums", "probe").await,
        Some("v2".to_string())
    );
}
