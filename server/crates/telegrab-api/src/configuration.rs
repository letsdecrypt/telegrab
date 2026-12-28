use crate::telemetry;
use secrecy::{ExposeSecret, SecretString};
use serde::Deserialize;
use serde_aux::field_attributes::deserialize_number_from_string;
use sqlx_postgres::{PgConnectOptions, PgSslMode};
use std::collections::HashMap;
pub use telegrab_fx::cache::CacheSettings;
pub use telegrab_fx::fetch::HttpClientSettings;
use telegrab_task::TaskKind;

pub fn get_configuration() -> Result<Settings, config::ConfigError> {
    // TELEGRAB_CONFIG_DIR overrides the default <cwd>/configuration lookup;
    // the packaged deb uses it to load /etc/telegrab/configuration.
    let configuration_directory = match std::env::var("TELEGRAB_CONFIG_DIR") {
        Ok(dir) => std::path::PathBuf::from(dir),
        Err(_) => {
            let base_path =
                std::env::current_dir().expect("Failed to determine the current directory");
            base_path.join("configuration")
        }
    };
    let environment: Environment = std::env::var("APP_ENVIRONMENT")
        .unwrap_or_else(|_| "local".into())
        .try_into()
        .expect("Failed to parse APP_ENVIRONMENT.");
    let environment_filename = format!("{}.yaml", environment.as_str());
    let settings = config::Config::builder()
        .add_source(config::File::from(
            configuration_directory.join("base.yaml"),
        ))
        .add_source(config::File::from(
            configuration_directory.join(&environment_filename),
        ))
        .add_source(
            config::Environment::with_prefix("APP")
                .prefix_separator("_")
                .separator("__"),
        )
        .build()?;
    settings.try_deserialize::<Settings>()
}
pub enum Environment {
    Local,
    Production,
}

impl Environment {
    pub fn as_str(&self) -> &'static str {
        match self {
            Environment::Local => "local",
            Environment::Production => "production",
        }
    }
}

impl TryFrom<String> for Environment {
    type Error = String;

    fn try_from(s: String) -> Result<Self, Self::Error> {
        match s.to_string().as_str() {
            "local" => Ok(Self::Local),
            "production" => Ok(Self::Production),
            other => Err(format!(
                "{} is not a supported environment.Use either `local` or `production`",
                other
            )),
        }
    }
}

#[derive(Deserialize, Debug, Clone)]
pub struct Settings {
    pub database: DatabaseSettings,
    pub application: ApplicationSettings,
    pub http_client: HttpClientSettings,
    pub worker: WorkerSettings,
    pub logger: LoggerSettings,
    #[serde(default)]
    pub auth: AuthSettings,
    #[serde(default)]
    pub cache: CacheSettings,
    pub pic_dir: String,
    pub cbz_dir: String,
}

/// Optional admin-token authentication.
///
/// When `admin_token` is set, all GraphQL mutations require the same value in
/// the `X-Admin-Token` request header; queries and subscriptions stay public.
/// `None` (or an empty string) disables authentication entirely.
#[derive(Deserialize, Debug, Clone, Default)]
pub struct AuthSettings {
    pub admin_token: Option<String>,
}

impl AuthSettings {
    /// The effective token; empty strings count as "disabled"
    pub fn effective_token(&self) -> Option<&str> {
        self.admin_token
            .as_deref()
            .map(str::trim)
            .filter(|t| !t.is_empty())
    }
}

#[derive(Deserialize, Debug, Clone)]
pub struct WorkerSettings {
    #[serde(
        deserialize_with = "deserialize_worker_count",
        default = "cached_cpu_count"
    )]
    pub count: usize,
    #[serde(deserialize_with = "deserialize_number_from_string")]
    pub max_completed_tasks: usize,
    #[serde(deserialize_with = "deserialize_number_from_string")]
    pub auto_cleanup_interval_secs: u64,
    #[serde(default = "default_max_total_tasks")]
    #[serde(deserialize_with = "deserialize_number_from_string")]
    pub max_total_tasks: usize,
    #[serde(default)]
    pub concurrency: WorkerConcurrencySettings,
}

#[derive(Deserialize, Debug, Clone)]
pub struct WorkerConcurrencySettings {
    #[serde(default = "default_conc_parse")]
    pub html_parse: usize,
    #[serde(default = "default_conc_single")]
    pub html_parse_all: usize,
    #[serde(default = "default_conc_download")]
    pub doc_download: usize,
    #[serde(default = "default_conc_pic")]
    pub pic_download: usize,
    #[serde(default = "default_conc_single")]
    pub cbz_archive: usize,
    #[serde(default = "default_conc_single")]
    pub scan_dir: usize,
    #[serde(default = "default_conc_parse")]
    pub remove_cbz: usize,
    #[serde(default = "default_conc_parse")]
    pub fs_cbz_added: usize,
    #[serde(default = "default_conc_parse")]
    pub fs_cbz_removed: usize,
}

fn default_conc_parse() -> usize {
    2
}
fn default_conc_single() -> usize {
    1
}
fn default_conc_download() -> usize {
    2
}
fn default_conc_pic() -> usize {
    10
}

impl Default for WorkerConcurrencySettings {
    fn default() -> Self {
        Self {
            html_parse: default_conc_parse(),
            html_parse_all: default_conc_single(),
            doc_download: default_conc_download(),
            pic_download: default_conc_pic(),
            cbz_archive: default_conc_single(),
            scan_dir: default_conc_single(),
            remove_cbz: default_conc_parse(),
            fs_cbz_added: default_conc_parse(),
            fs_cbz_removed: default_conc_parse(),
        }
    }
}

impl WorkerConcurrencySettings {
    pub fn to_limits(&self) -> HashMap<TaskKind, usize> {
        HashMap::from([
            (TaskKind::HtmlParse, self.html_parse.max(1)),
            (TaskKind::HtmlParseAll, self.html_parse_all.max(1)),
            (TaskKind::DocDownload, self.doc_download.max(1)),
            (TaskKind::PicDownload, self.pic_download.max(1)),
            (TaskKind::CbzArchive, self.cbz_archive.max(1)),
            (TaskKind::ScanDir, self.scan_dir.max(1)),
            (TaskKind::RemoveCbz, self.remove_cbz.max(1)),
            (TaskKind::FSCbzAdded, self.fs_cbz_added.max(1)),
            (TaskKind::FSCbzRemoved, self.fs_cbz_removed.max(1)),
        ])
    }
}

fn default_max_total_tasks() -> usize {
    1000
}

fn cached_cpu_count() -> usize {
    static CPU_COUNT: std::sync::OnceLock<usize> = std::sync::OnceLock::new();
    *CPU_COUNT.get_or_init(|| {
        std::thread::available_parallelism()
            .map(|n| n.get())
            .unwrap_or(4)
    })
}

fn deserialize_worker_count<'de, D>(deserializer: D) -> Result<usize, D::Error>
where
    D: serde::Deserializer<'de>,
{
    use serde::de::{self, Visitor};
    use std::fmt;

    struct WorkerCountVisitor;

    impl<'de> Visitor<'de> for WorkerCountVisitor {
        type Value = usize;

        fn expecting(&self, formatter: &mut fmt::Formatter) -> fmt::Result {
            formatter.write_str("a worker count (non-negative integer or string)")
        }

        fn visit_u64<E: de::Error>(self, v: u64) -> Result<usize, E> {
            if v == 0 {
                Ok(cached_cpu_count())
            } else {
                Ok(v as usize)
            }
        }

        fn visit_i64<E: de::Error>(self, v: i64) -> Result<usize, E> {
            if v <= 0 {
                Ok(cached_cpu_count())
            } else {
                Ok(v as usize)
            }
        }

        fn visit_str<E: de::Error>(self, v: &str) -> Result<usize, E> {
            let count: usize = v.parse().map_err(de::Error::custom)?;
            if count == 0 {
                Ok(cached_cpu_count())
            } else {
                Ok(count)
            }
        }
    }

    deserializer.deserialize_any(WorkerCountVisitor)
}

impl Default for WorkerSettings {
    fn default() -> Self {
        Self {
            count: cached_cpu_count(),
            max_completed_tasks: 100,
            auto_cleanup_interval_secs: 60,
            max_total_tasks: 1000,
            concurrency: WorkerConcurrencySettings::default(),
        }
    }
}

#[derive(Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum ListenerType {
    Tcp,
    Uds,
}

#[derive(Deserialize, Debug, Clone)]
pub struct ListenerConfig {
    #[serde(rename = "type")]
    pub listener_type: ListenerType,
    pub address: String,
}

impl Default for ListenerConfig {
    fn default() -> Self {
        Self {
            listener_type: ListenerType::Tcp,
            address: "127.0.0.1:9000".into(),
        }
    }
}

#[derive(Deserialize, Debug, Clone)]
pub struct ApplicationSettings {
    pub listeners: Vec<ListenerConfig>,
    pub base_url: String,
}

impl Default for ApplicationSettings {
    fn default() -> Self {
        Self {
            listeners: vec![ListenerConfig::default()],
            base_url: "http://localhost:9000".into(),
        }
    }
}
#[derive(Deserialize, Debug, Clone)]
pub struct DatabaseSettings {
    pub username: String,
    pub password: SecretString,
    #[serde(deserialize_with = "deserialize_number_from_string")]
    pub port: u16,
    pub host: String,
    pub database_name: String,
    pub require_ssl: bool,
    #[serde(default = "default_auto_migrate")]
    pub auto_migrate: bool,
    #[serde(default = "default_max_connections")]
    #[serde(deserialize_with = "deserialize_number_from_string")]
    pub max_connections: u32,
    #[serde(default = "default_min_connections")]
    #[serde(deserialize_with = "deserialize_number_from_string")]
    pub min_connections: u32,
}

fn default_auto_migrate() -> bool {
    true
}
fn default_max_connections() -> u32 {
    10
}
fn default_min_connections() -> u32 {
    2
}

impl DatabaseSettings {
    pub fn with_db(&self) -> PgConnectOptions {
        self.without_db().database(&self.database_name)
    }

    pub fn without_db(&self) -> PgConnectOptions {
        let ssl_mode = if self.require_ssl {
            PgSslMode::Require
        } else {
            PgSslMode::Prefer
        };
        if self.host.starts_with("/") {
            // Unix socket, so we don't need other options.
            return PgConnectOptions::new().host(&self.host);
        }
        PgConnectOptions::new()
            .host(&self.host)
            .port(self.port)
            .username(&self.username)
            .password(self.password.expose_secret())
            .ssl_mode(ssl_mode)
    }
}

#[derive(Deserialize, Debug, Clone)]
pub struct LoggerSettings {
    pub pretty_backtrace: bool,
    pub level: telemetry::LogLevel,
    pub format: telemetry::Format,
}
