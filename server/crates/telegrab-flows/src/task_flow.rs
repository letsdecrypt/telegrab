//! Task flow rules (transitional wrappers around domain task rules).

use telegrab_domain::task_rules;

pub fn can_auto_retry(retry_count: u32, max_retries: u32) -> bool {
    task_rules::can_auto_retry(retry_count, max_retries)
}
