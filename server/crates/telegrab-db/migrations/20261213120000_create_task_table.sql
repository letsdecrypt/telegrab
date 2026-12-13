-- Task persistence: the queue survives restarts / crashes.
-- PROCESSING rows are reset to PENDING on startup by the application.
create table task
(
    id          uuid primary key,
    task_type   jsonb       not null,
    status      text        not null, -- Pending | Processing | Completed | Failed
    created_at  timestamptz not null,
    started_at  timestamptz,
    completed_at timestamptz,
    result      text,
    error       text
);

create index idx_task_status on task (status);
create index idx_task_created_at on task (created_at);
