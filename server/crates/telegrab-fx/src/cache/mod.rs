//! Optional Garnet/Redis (RESP) cache FX client.
//!
//! Fail-open: an empty `url` disables the cache; connection/protocol errors
//! degrade to no-cache and never fail business requests. Values are JSON
//! keyed by a namespace version (`INCR` after writes) with a schema version
//! prefix and TTL.

use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use std::fmt;
use std::sync::Arc;
use std::sync::atomic::{AtomicU8, Ordering};
use std::time::Duration;
use tokio::sync::RwLock;

fn default_key_prefix() -> String {
    "telegrab".to_string()
}
fn default_connect_timeout_ms() -> u64 {
    500
}
fn default_op_timeout_ms() -> u64 {
    200
}
fn default_ttl_secs() -> u64 {
    300
}
fn default_reconnect_interval_secs() -> u64 {
    60
}
fn default_schema_version() -> u32 {
    1
}

#[derive(Debug, Clone, Deserialize)]
pub struct CacheSettings {
    /// Empty string disables caching. Example: `redis://127.0.0.1:6379`.
    #[serde(default)]
    pub url: String,
    #[serde(default = "default_key_prefix")]
    pub key_prefix: String,
    #[serde(default = "default_connect_timeout_ms")]
    pub connect_timeout_ms: u64,
    #[serde(default = "default_op_timeout_ms")]
    pub op_timeout_ms: u64,
    #[serde(default = "default_ttl_secs")]
    pub default_ttl_secs: u64,
    #[serde(default = "default_reconnect_interval_secs")]
    pub reconnect_interval_secs: u64,
    #[serde(default = "default_schema_version")]
    pub schema_version: u32,
}

impl Default for CacheSettings {
    fn default() -> Self {
        Self {
            url: String::new(),
            key_prefix: default_key_prefix(),
            connect_timeout_ms: default_connect_timeout_ms(),
            op_timeout_ms: default_op_timeout_ms(),
            default_ttl_secs: default_ttl_secs(),
            reconnect_interval_secs: default_reconnect_interval_secs(),
            schema_version: default_schema_version(),
        }
    }
}

impl CacheSettings {
    pub fn enabled(&self) -> bool {
        !self.url.trim().is_empty()
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum CacheStatus {
    Disabled,
    Connected,
    Degraded,
}

impl CacheStatus {
    fn from_u8(v: u8) -> Self {
        match v {
            1 => Self::Connected,
            2 => Self::Degraded,
            _ => Self::Disabled,
        }
    }
    fn as_u8(self) -> u8 {
        match self {
            Self::Disabled => 0,
            Self::Connected => 1,
            Self::Degraded => 2,
        }
    }
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Disabled => "disabled",
            Self::Connected => "connected",
            Self::Degraded => "degraded",
        }
    }
}

struct Inner {
    config: CacheSettings,
    backend: RwLock<Option<redis::aio::ConnectionManager>>,
    status: AtomicU8,
}

#[derive(Clone)]
pub struct CacheClient {
    inner: Arc<Inner>,
}

impl fmt::Debug for CacheClient {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("CacheClient")
            .field("enabled", &self.inner.config.enabled())
            .field("status", &self.status())
            .finish()
    }
}

fn redact_url(url: &str) -> String {
    match url::Url::parse(url) {
        Ok(mut parsed) => {
            if parsed.password().is_some() {
                let _ = parsed.set_password(Some("***"));
            }
            parsed.to_string()
        }
        Err(_) => "<invalid-url>".to_string(),
    }
}

impl CacheClient {
    pub fn disabled() -> Self {
        Self {
            inner: Arc::new(Inner {
                config: CacheSettings::default(),
                backend: RwLock::new(None),
                status: AtomicU8::new(CacheStatus::Disabled.as_u8()),
            }),
        }
    }

    pub async fn new(config: CacheSettings) -> Self {
        if !config.enabled() {
            return Self::disabled();
        }
        let inner = Arc::new(Inner {
            config,
            backend: RwLock::new(None),
            status: AtomicU8::new(CacheStatus::Degraded.as_u8()),
        });
        let client = Self { inner };
        if !client.try_connect().await {
            tracing::warn!(
                cache_url = %redact_url(&client.inner.config.url),
                "cache configured but unavailable; running without cache (will retry in background)"
            );
        }
        client
    }

    pub fn status(&self) -> CacheStatus {
        CacheStatus::from_u8(self.inner.status.load(Ordering::Acquire))
    }

    pub fn config(&self) -> &CacheSettings {
        &self.inner.config
    }

    fn set_status(&self, status: CacheStatus) {
        let prev = CacheStatus::from_u8(self.inner.status.swap(status.as_u8(), Ordering::AcqRel));
        if prev != status {
            tracing::info!(cache_status = status.as_str(), "cache status changed");
        }
    }

    async fn try_connect(&self) -> bool {
        if !self.inner.config.enabled() {
            return false;
        }
        let url = self.inner.config.url.trim().to_string();
        let connect_timeout = Duration::from_millis(self.inner.config.connect_timeout_ms.max(1));
        let op_timeout = Duration::from_millis(self.inner.config.op_timeout_ms.max(1));

        let connect = async {
            let client = redis::Client::open(url).map_err(|e| e.to_string())?;
            let mut conn = redis::aio::ConnectionManager::new(client)
                .await
                .map_err(|e| e.to_string())?;
            let pong: String = redis::cmd("PING")
                .query_async(&mut conn)
                .await
                .map_err(|e| e.to_string())?;
            if pong != "PONG" {
                return Err(format!("unexpected PING reply: {pong}"));
            }
            Ok::<_, String>(conn)
        };
        let result = match tokio::time::timeout(connect_timeout, connect).await {
            Ok(Ok(conn)) => Ok(conn),
            Ok(Err(e)) => Err(e),
            Err(_) => Err("connect timeout".to_string()),
        };
        match result {
            Ok(mut conn) => {
                // Exercise the operation timeout once too.
                let ping = tokio::time::timeout(
                    op_timeout,
                    redis::cmd("PING").query_async::<String>(&mut conn),
                )
                .await;
                match ping {
                    Ok(Ok(_)) => {
                        *self.inner.backend.write().await = Some(conn);
                        self.set_status(CacheStatus::Connected);
                        true
                    }
                    Ok(Err(e)) => {
                        tracing::debug!("cache PING failed: {e}");
                        self.set_status(CacheStatus::Degraded);
                        false
                    }
                    Err(_) => {
                        tracing::debug!("cache PING timed out");
                        self.set_status(CacheStatus::Degraded);
                        false
                    }
                }
            }
            Err(e) => {
                tracing::debug!("cache connection failed: {e}");
                self.set_status(CacheStatus::Degraded);
                false
            }
        }
    }

    /// Spawn a background task that retries connecting when configured but
    /// degraded (e.g. Garnet started after telegrab).
    pub fn spawn_reconnect(&self) {
        if !self.inner.config.enabled() {
            return;
        }
        let interval_secs = self.inner.config.reconnect_interval_secs.max(1);
        let client = self.clone();
        tokio::spawn(async move {
            let mut interval = tokio::time::interval(Duration::from_secs(interval_secs));
            interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
            interval.tick().await;
            loop {
                interval.tick().await;
                if client.status() != CacheStatus::Connected {
                    let _ = client.try_connect().await;
                }
            }
        });
    }

    async fn connection(&self) -> Option<redis::aio::ConnectionManager> {
        self.inner.backend.read().await.clone()
    }

    async fn mark_degraded(&self) {
        *self.inner.backend.write().await = None;
        self.set_status(CacheStatus::Degraded);
    }

    fn op_timeout(&self) -> Duration {
        Duration::from_millis(self.inner.config.op_timeout_ms.max(1))
    }

    fn version_key(&self, namespace: &str) -> String {
        format!(
            "{}:v{}:ver:{}",
            self.inner.config.key_prefix, self.inner.config.schema_version, namespace
        )
    }

    fn value_key(&self, namespace: &str, version: &str, suffix: &str) -> String {
        format!(
            "{}:v{}:{}:{}:{}",
            self.inner.config.key_prefix,
            self.inner.config.schema_version,
            namespace,
            version,
            suffix
        )
    }

    async fn get_version_and_conn(
        &self,
        conn: &mut redis::aio::ConnectionManager,
        namespace: &str,
    ) -> Result<String, ()> {
        let ver_key = self.version_key(namespace);
        let ver: Option<String> = redis::cmd("GET")
            .arg(&ver_key)
            .query_async(conn)
            .await
            .map_err(|_| ())?;
        Ok(ver.unwrap_or_else(|| "0".to_string()))
    }

    /// Read a JSON value under the current namespace version. Any cache error
    /// or corrupt value is treated as a miss (fail-open).
    pub async fn get_versioned_json<T: DeserializeOwned>(
        &self,
        namespace: &str,
        suffix: &str,
    ) -> Option<T> {
        let mut conn = self.connection().await?;
        let timeout = self.op_timeout();
        let result = tokio::time::timeout(timeout, async {
            let version = self.get_version_and_conn(&mut conn, namespace).await?;
            let key = self.value_key(namespace, &version, suffix);
            let raw: Option<String> = redis::cmd("GET")
                .arg(&key)
                .query_async(&mut conn)
                .await
                .map_err(|_| ())?;
            raw.ok_or(())
        })
        .await;
        let raw = match result {
            Ok(Ok(raw)) => raw,
            Ok(Err(())) => return None,
            Err(_) => {
                tracing::debug!(namespace, "cache GET timed out; degrading");
                self.mark_degraded().await;
                return None;
            }
        };
        match serde_json::from_str::<T>(&raw) {
            Ok(value) => Some(value),
            Err(e) => {
                tracing::debug!("cache value decode failed for {namespace}: {e}");
                None
            }
        }
    }

    /// Write a JSON value under the current namespace version with TTL.
    pub async fn set_versioned_json<T: Serialize>(
        &self,
        namespace: &str,
        suffix: &str,
        value: &T,
        ttl_secs: Option<u64>,
    ) {
        let Ok(json) = serde_json::to_string(value) else {
            return;
        };
        let ttl = ttl_secs
            .unwrap_or(self.inner.config.default_ttl_secs)
            .max(1);
        let Some(mut conn) = self.connection().await else {
            return;
        };
        let timeout = self.op_timeout();
        let result = tokio::time::timeout(timeout, async {
            let version = self.get_version_and_conn(&mut conn, namespace).await?;
            let key = self.value_key(namespace, &version, suffix);
            let _: () = redis::cmd("SET")
                .arg(&key)
                .arg(json)
                .arg("EX")
                .arg(ttl)
                .query_async(&mut conn)
                .await
                .map_err(|_| ())?;
            Ok::<(), ()>(())
        })
        .await;
        if !matches!(result, Ok(Ok(()))) {
            tracing::debug!(namespace, "cache SET failed/timed out; degrading");
            self.mark_degraded().await;
        }
    }

    /// Increment the namespace version after a successful write, invalidating
    /// all previous keys for that namespace (they expire via TTL).
    pub async fn bump_versions(&self, namespaces: &[&str]) {
        let Some(mut conn) = self.connection().await else {
            return;
        };
        let timeout = self.op_timeout();
        for namespace in namespaces {
            let key = self.version_key(namespace);
            let result = tokio::time::timeout(timeout, async {
                let _: i64 = redis::cmd("INCR")
                    .arg(&key)
                    .query_async(&mut conn)
                    .await
                    .map_err(|_| ())?;
                Ok::<(), ()>(())
            })
            .await;
            if !matches!(result, Ok(Ok(()))) {
                tracing::debug!(namespace, "cache version bump failed/timed out; degrading");
                self.mark_degraded().await;
                return;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cache_settings_defaults_disable_cache() {
        let cfg = CacheSettings::default();
        assert!(!cfg.enabled());
        assert_eq!(cfg.key_prefix, "telegrab");
        assert_eq!(cfg.default_ttl_secs, 300);
    }

    #[test]
    fn cache_status_strings() {
        assert_eq!(CacheStatus::Disabled.as_str(), "disabled");
        assert_eq!(CacheStatus::Connected.as_str(), "connected");
        assert_eq!(CacheStatus::Degraded.as_str(), "degraded");
    }

    #[tokio::test]
    async fn disabled_cache_operations_are_noops() {
        let cache = CacheClient::disabled();
        assert_eq!(cache.status(), CacheStatus::Disabled);
        assert!(
            cache
                .get_versioned_json::<String>("albums", "x")
                .await
                .is_none()
        );
        cache
            .set_versioned_json("albums", "x", &"v".to_string(), None)
            .await;
        cache.bump_versions(&["albums"]).await;
    }
}
