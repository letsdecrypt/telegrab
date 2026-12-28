-- Durable delayed retry scheduling and dead-letter status support.
ALTER TABLE task ADD COLUMN IF NOT EXISTS next_run_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_task_next_run_at ON task (next_run_at) WHERE next_run_at IS NOT NULL;
