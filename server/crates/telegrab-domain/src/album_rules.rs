//! Album import/validate rules.

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum AlbumRuleError {
    EmptyUrl,
    InvalidUrl,
    UnsupportedHost,
    UnsupportedScheme,
}

impl std::fmt::Display for AlbumRuleError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::EmptyUrl => write!(f, "url must not be empty"),
            Self::InvalidUrl => write!(f, "url is not valid"),
            Self::UnsupportedScheme => write!(f, "url scheme must be http or https"),
            Self::UnsupportedHost => write!(f, "url host is not telegra.ph"),
        }
    }
}

impl std::error::Error for AlbumRuleError {}

/// Validate that `url` is an http(s) telegra.ph URL.
pub fn validate_telegra_url(url: &str) -> Result<(), AlbumRuleError> {
    let trimmed = url.trim();
    if trimmed.is_empty() {
        return Err(AlbumRuleError::EmptyUrl);
    }
    let parsed = url::Url::parse(trimmed).map_err(|_| AlbumRuleError::InvalidUrl)?;
    match parsed.scheme() {
        "http" | "https" => {}
        _ => return Err(AlbumRuleError::UnsupportedScheme),
    }
    let host = parsed
        .host_str()
        .map(|h| h.to_ascii_lowercase())
        .ok_or(AlbumRuleError::InvalidUrl)?;
    if host != "telegra.ph" && !host.ends_with(".telegra.ph") {
        return Err(AlbumRuleError::UnsupportedHost);
    }
    let has_path = parsed
        .path_segments()
        .map(|mut s| s.next().is_some())
        .unwrap_or(false);
    if !has_path {
        return Err(AlbumRuleError::InvalidUrl);
    }
    Ok(())
}

/// Duplicate check for an already imported URL.
pub fn is_duplicate_url(url: &str, existing_url: Option<&str>) -> bool {
    existing_url.is_some_and(|existing| existing == url)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_telegra_ph_url() {
        assert!(validate_telegra_url("https://telegra.ph/sample-01-01").is_ok());
        assert!(validate_telegra_url("http://telegra.ph/sample").is_ok());
    }

    #[test]
    fn rejects_invalid_urls() {
        assert_eq!(validate_telegra_url(""), Err(AlbumRuleError::EmptyUrl));
        assert_eq!(
            validate_telegra_url("not a url"),
            Err(AlbumRuleError::InvalidUrl)
        );
        assert_eq!(
            validate_telegra_url("ftp://telegra.ph/x"),
            Err(AlbumRuleError::UnsupportedScheme)
        );
        assert_eq!(
            validate_telegra_url("https://example.com/x"),
            Err(AlbumRuleError::UnsupportedHost)
        );
    }

    #[test]
    fn duplicate_url_check() {
        assert!(is_duplicate_url("a", Some("a")));
        assert!(!is_duplicate_url("a", Some("b")));
        assert!(!is_duplicate_url("a", None));
    }
}
