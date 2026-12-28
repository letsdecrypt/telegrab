//! systemd readiness / watchdog notifications.
//!
//! No-ops when running outside systemd (`NOTIFY_SOCKET` unset), so local
//! development and tests do not require systemd.

use std::time::Duration;

#[cfg(unix)]
fn notify_socket_configured() -> bool {
    std::env::var_os("NOTIFY_SOCKET").is_some()
}

#[cfg(unix)]
fn send(states: &[sd_notify::NotifyState<'_>]) {
    if !notify_socket_configured() {
        return;
    }
    // Keep NOTIFY_SOCKET in the environment for subsequent watchdog pings.
    if let Err(err) = sd_notify::notify(false, states) {
        tracing::warn!("failed to send systemd notification: {err}");
    }
}

/// Send `READY=1` after all listeners are accepting connections.
pub fn notify_ready() {
    #[cfg(unix)]
    send(&[sd_notify::NotifyState::Ready]);
}

/// Start the single process-level watchdog heartbeat (`WATCHDOG=1`).
pub fn spawn_watchdog() {
    #[cfg(unix)]
    {
        if !notify_socket_configured() {
            return;
        }
        tokio::spawn(async move {
            let mut interval = tokio::time::interval(Duration::from_secs(30));
            interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            loop {
                interval.tick().await;
                send(&[sd_notify::NotifyState::Watchdog]);
            }
        });
    }
}
