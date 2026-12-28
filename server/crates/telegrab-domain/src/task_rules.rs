//! Task retry / transition rules (pure).

/// Whether a failed task is still allowed to auto-retry.
pub fn can_auto_retry(retry_count: u32, max_retries: u32) -> bool {
    retry_count < max_retries
}

/// Whether a task has exhausted its automatic retry budget.
pub fn is_exhausted(retry_count: u32, max_retries: u32) -> bool {
    retry_count >= max_retries
}

/// Heuristic classification of transient failures that are safe to auto-retry.
pub fn is_transient_error(message: &str) -> bool {
    let msg = message.to_ascii_lowercase();
    [
        "timeout",
        "timed out",
        "networkerror",
        "network error",
        "request failed",
        "connection",
        "connection reset",
        "temporarily unavailable",
        "http error: 5",
        "HTTPError(5",
    ]
    .iter()
    .any(|needle| msg.contains(&needle.to_ascii_lowercase()))
}

/// Exponential backoff in seconds for the given (already incremented) retry count.
pub fn retry_backoff_secs(retry_count: u32) -> u64 {
    let exponent = retry_count.saturating_sub(1).min(6);
    1u64 << exponent
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn transient_error_and_backoff() {
        assert!(is_transient_error("NetworkError: request failed: timeout"));
        assert!(!is_transient_error("HTTP error: 404 Not Found"));
        assert_eq!(retry_backoff_secs(1), 1);
        assert_eq!(retry_backoff_secs(2), 2);
        assert_eq!(retry_backoff_secs(3), 4);
    }

    #[test]
    fn retry_budget_boundaries() {
        assert!(can_auto_retry(0, 3));
        assert!(can_auto_retry(2, 3));
        assert!(!can_auto_retry(3, 3));
        assert!(is_exhausted(3, 3));
    }
}
