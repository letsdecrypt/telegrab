//! Task retry / transition rules (pure).

/// Whether a failed task is still allowed to auto-retry.
pub fn can_auto_retry(retry_count: u32, max_retries: u32) -> bool {
    retry_count < max_retries
}

/// Whether a task has exhausted its automatic retry budget.
pub fn is_exhausted(retry_count: u32, max_retries: u32) -> bool {
    retry_count >= max_retries
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn retry_budget_boundaries() {
        assert!(can_auto_retry(0, 3));
        assert!(can_auto_retry(2, 3));
        assert!(!can_auto_retry(3, 3));
        assert!(is_exhausted(3, 3));
    }
}
