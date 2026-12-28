//! Task flow rules (transitional wrappers around domain task rules).

use telegrab_domain::task_rules;

pub fn can_auto_retry(retry_count: u32, max_retries: u32) -> bool {
    task_rules::can_auto_retry(retry_count, max_retries)
}

pub fn is_transient_error(message: &str) -> bool {
    task_rules::is_transient_error(message)
}

pub fn retry_backoff_secs(retry_count: u32) -> u64 {
    task_rules::retry_backoff_secs(retry_count)
}
