pub mod config;
pub use config::HttpClientSettings;
use reqwest::Client;
use scraper::{Html, Selector};
use std::collections::HashSet;
use std::path::Path;
use std::sync::Arc;
use std::time::{Duration, Instant};
use telegrab_model::entity::album::TelegraphPost;
use tokio::sync::RwLock;

/// Minimum spacing between outgoing requests to telegra.ph (be a polite
/// scraper). Slot-reservation via CAS on a shared nanosecond timestamp.
const MIN_REQUEST_INTERVAL_NANOS: u64 = 200_000_000;

async fn rate_limit() {
    use std::sync::atomic::{AtomicU64, Ordering};
    static LAST_SLOT: AtomicU64 = AtomicU64::new(0);
    loop {
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos() as u64)
            .unwrap_or(0);
        let last = LAST_SLOT.load(Ordering::Acquire);
        // next free slot: strictly after the previous reservation
        let next = last.max(now).saturating_add(MIN_REQUEST_INTERVAL_NANOS);
        if LAST_SLOT
            .compare_exchange(last, next, Ordering::AcqRel, Ordering::Acquire)
            .is_ok()
        {
            let wait = next.saturating_sub(now);
            if wait > 0 {
                tokio::time::sleep(std::time::Duration::from_nanos(wait)).await;
            }
            return;
        }
    }
}

/// Retry budget for transient network failures.
const MAX_ATTEMPTS: u32 = 3;

/// Outcome of one attempt inside [`with_retry`].
enum RetryOutcome<T, E> {
    Success(T),
    /// fail the whole operation immediately (4xx, invalid content, ...)
    Permanent(E),
    /// transient — retry with backoff (network error, 5xx)
    Retry(E),
}

/// Run a fallible async operation with exponential backoff
/// (500ms · 1s · 2s, up to [`MAX_ATTEMPTS`] attempts).
async fn with_retry<T, E, F, Fut>(label: &str, mut f: F) -> Result<T, E>
where
    F: FnMut() -> Fut,
    Fut: std::future::Future<Output = RetryOutcome<T, E>>,
{
    let mut attempt = 1;
    loop {
        match f().await {
            RetryOutcome::Success(v) => return Ok(v),
            RetryOutcome::Permanent(e) => return Err(e),
            RetryOutcome::Retry(e) => {
                if attempt >= MAX_ATTEMPTS {
                    tracing::warn!("{label} failed after {MAX_ATTEMPTS} attempts");
                    return Err(e);
                }
                let backoff = std::time::Duration::from_millis(500 * 2u64.pow(attempt - 1));
                tracing::warn!(
                    "{label} attempt {attempt}/{} failed, retrying in {:?}",
                    MAX_ATTEMPTS,
                    backoff
                );
                tokio::time::sleep(backoff).await;
                attempt += 1;
            }
        }
    }
}

#[derive(Debug, Clone)]
pub struct HttpClientManager {
    client: Arc<Client>,
    config: Arc<RwLock<HttpClientSettings>>,
}

impl HttpClientManager {
    pub fn new(config: Option<HttpClientSettings>) -> Self {
        let config = config.unwrap_or_default();
        tracing::debug!("Creating HTTP client with settings: {:?}", config);
        let client_builder = Client::builder()
            .connect_timeout(Duration::from_secs(config.connect_timeout_secs))
            .timeout(Duration::from_secs(config.timeout_secs))
            .tcp_nodelay(true)
            .tcp_keepalive(Duration::from_secs(60))
            .http2_adaptive_window(true)
            .http2_initial_stream_window_size(Some(2 * 1024 * 1024))
            .http2_initial_connection_window_size(Some(4 * 1024 * 1024))
            .user_agent(&config.user_agent);
        let client = if config.pool_enabled {
            client_builder
                .pool_max_idle_per_host(config.max_connections)
                .build()
                .unwrap_or_else(|_| Client::new())
        } else {
            client_builder.build().unwrap_or_else(|_| Client::new())
        };
        Self {
            client: Arc::new(client),
            config: Arc::new(RwLock::new(config)),
        }
    }

    pub fn client(&self) -> Arc<Client> {
        self.client.clone()
    }
    pub async fn config(&self) -> HttpClientSettings {
        let config = self.config.read().await;
        config.clone()
    }
    pub async fn update_config(&self, new_config: HttpClientSettings) -> Result<(), String> {
        tracing::info!("Updating HTTP client config to: {:?}", new_config);
        let client_builder = Client::builder()
            .connect_timeout(Duration::from_secs(new_config.connect_timeout_secs))
            .timeout(Duration::from_secs(new_config.timeout_secs))
            .user_agent(&new_config.user_agent);
        // fixme: update client
        let _client = if new_config.pool_enabled {
            client_builder
                .pool_max_idle_per_host(new_config.max_connections)
                .build()
                .map_err(|e| format!("Failed to create HTTP client with connection pool: {}", e))?
        } else {
            client_builder
                .build()
                .map_err(|e| format!("Failed to create HTTP client: {}", e))?
        };
        {
            let mut config = self.config.write().await;
            *config = new_config;
            // todo: update client
        }

        tracing::warn!(
            "HTTP client config updated, new config will take effect after next restart"
        );
        Ok(())
    }
    pub async fn download_file<P: AsRef<Path>>(
        &self,
        url: &str,
        save_path: P,
    ) -> Result<DownloadResult, DownloadError> {
        let save_path_ref = save_path.as_ref();
        tracing::info!("Downloading file: {} -> {}", url, save_path_ref.display());
        let start_time = Instant::now();

        let (response, content_type) = with_retry("download", || async {
            rate_limit().await;
            let response = match self
                .client
                .get(url)
                .header("Referer", "https://telegra.ph/")
                .send()
                .await
            {
                Ok(r) => r,
                Err(e) => {
                    return RetryOutcome::Retry(DownloadError::NetworkError(format!(
                        "Request failed: {e}"
                    )));
                }
            };
            let status = response.status();
            if status.is_server_error() {
                // transient: retry 5xx
                return RetryOutcome::Retry(DownloadError::HTTPError(
                    status.as_u16(),
                    status.to_string(),
                ));
            }
            if !status.is_success() {
                // 4xx and friends are permanent
                return RetryOutcome::Permanent(DownloadError::HTTPError(
                    status.as_u16(),
                    status.to_string(),
                ));
            }
            let ct = response
                .headers()
                .get(reqwest::header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .unwrap_or_default()
                .to_string();
            RetryOutcome::Success((response, ct))
        })
        .await?;

        if !content_type.starts_with("image/") {
            return Err(DownloadError::InvalidContent(format!(
                "expected an image content-type, got {:?}",
                content_type
            )));
        }

        let content_length = response.content_length().unwrap_or(0);
        tracing::info!("file size: {} bytes", content_length);
        let bytes = response
            .bytes()
            .await
            .map_err(|e| DownloadError::IOError(format!("Failed to read response bytes: {}", e)))?;
        // Write to a unique temp file then atomically rename so timeouts or
        // crashes never leave a truncated final image.
        static PART_SEQ: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
        let part_seq = PART_SEQ.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        let tmp_path =
            save_path_ref.with_extension(format!("part-{}-{}", std::process::id(), part_seq));
        if let Err(e) = tokio::fs::write(&tmp_path, &bytes).await {
            let _ = tokio::fs::remove_file(&tmp_path).await;
            return Err(DownloadError::IOError(format!("Failed to write file: {e}")));
        }
        if let Err(e) = tokio::fs::rename(&tmp_path, save_path_ref).await {
            let _ = tokio::fs::remove_file(&tmp_path).await;
            return Err(DownloadError::IOError(format!(
                "Failed to rename file: {e}"
            )));
        }

        let duration = start_time.elapsed();
        let speed = if duration.as_secs() > 0 {
            content_length as f64 / duration.as_secs_f64()
        } else {
            content_length as f64
        };
        tracing::info!(
            "Downloaded {} bytes in {:?}, speed: {:.2} bytes/sec",
            bytes.len(),
            duration,
            speed
        );

        Ok(DownloadResult {
            url: url.to_string(),
            size: content_length,
            save_path: save_path_ref.to_string_lossy().to_string(),
            duration,
            speed: speed as u64,
        })
    }
    pub async fn parse_telegraph_post(&self, url: &str) -> Result<TelegraphPost, reqwest::Error> {
        // 获取网页内容（限速 + 指数退避重试 5xx/网络错误）
        let html_content = with_retry("parse", || async {
            rate_limit().await;
            let response = match self.client.get(url).send().await {
                Ok(r) => r,
                Err(e) => return RetryOutcome::Retry(e),
            };
            if response.status().is_server_error() {
                // error_for_status builds a real reqwest::Error from the 5xx
                let err = response
                    .error_for_status()
                    .expect_err("status is 5xx so this is an Err");
                return RetryOutcome::Retry(err);
            }
            match response.text().await {
                Ok(body) => RetryOutcome::Success(body),
                Err(e) => RetryOutcome::Retry(e),
            }
        })
        .await?;
        Ok(parse_telegraph_html(&html_content, url))
    }
}

/// Parse a telegra.ph page from its HTML (pure; unit-testable without network).
pub fn parse_telegraph_html(html_content: &str, url: &str) -> TelegraphPost {
    {
        // 解析HTML
        let document = Html::parse_document(html_content);

        // 提取标题
        let title_selector =
            Selector::parse("h1").expect("h1 is a valid CSS selector and cannot fail");
        let title = document
            .select(&title_selector)
            .next()
            .map(|el| el.text().collect::<String>().trim().to_string())
            .unwrap_or_default();

        // 提取日期
        let date_selector = Selector::parse("time").expect("Failed to parse time selector");
        let date = document.select(&date_selector).next().map(|element| {
            let s = element.text().collect::<String>().trim().to_string();
            let l = element.attr("datetime");
            if let Some(datetime) = l {
                datetime.to_string()
            } else {
                s
            }
        });

        // 提取图片URL
        let img_selector = Selector::parse("img").expect("Failed to parse img selector");
        let mut image_urls = Vec::new();
        let mut seen_urls = HashSet::new();

        for img_element in document.select(&img_selector) {
            if let Some(src) = img_element.value().attr("src") {
                let full_url = if src.starts_with("http") {
                    src.to_string()
                } else if src.starts_with("/") {
                    format!("https://telegra.ph{}", src)
                } else {
                    continue;
                };

                // 避免重复URL
                if seen_urls.insert(full_url.clone()) {
                    image_urls.push(full_url);
                }
            }
        }

        TelegraphPost {
            url: url.to_string(),
            title,
            date,
            image_urls,
        }
    }
}

#[derive(Debug, Clone)]
pub struct DownloadResult {
    pub url: String,
    pub size: u64,
    pub save_path: String,
    pub duration: Duration,
    pub speed: u64,
}

#[derive(Debug, Clone, thiserror::Error)]
pub enum DownloadError {
    #[error("Network error: {0}")]
    NetworkError(String),
    #[error("HTTP error: {0}")]
    HTTPError(u16, String),
    #[error("IO error: {0}")]
    IOError(String),
    #[error("Invalid URL: {0}")]
    InvalidUrl(String),
    #[error("Invalid content: {0}")]
    InvalidContent(String),
}
