-- Task retry tracking: how often a task was re-queued (manual retry now,
-- auto-retry policy later). Cancelled is a new terminal status.
ALTER TABLE task
    ADD COLUMN retry_count int NOT NULL DEFAULT 0,
    ADD COLUMN max_retries int NOT NULL DEFAULT 3;
