# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build/run

All commands run from `server/` (the Rust workspace root of the monorepo).

```bash
cargo check                      # type-check only
cargo build --release            # production build
cargo run --bin telegrab         # start the server
cargo run --bin telegrabber -- <url>   # one-shot CLI fetch
```

There are no tests yet. Use `cargo check` as the minimum validation after changes.

## Architecture

**Workspace crates** (6 members, dependency order):

```
telegrab-model ─── data types (entities, DTOs)
  └─ telegrab-db ─── repository layer (sqlx queries, migrations)
       └─ telegrab-core ─── fetch/ (http client + page parsing),
                             archive/ (CBZ), service/ (business logic),
                             runtime/ (graceful shutdown, config, util)
            ├─ telegrab-task ─── task runtime: QueueState, worker pool,
            │                    auto-cleanup, fs watcher (no HTTP deps)
            │      └─ telegrab ─── axum server: GraphQL + OPDS + health +
            │                     /resource; assembles TaskContext and spawns
            │                     the task runtime
            └─ telegrabber ─── standalone CLI (no DB, one-shot download+archive)
```

**Key patterns:**

- **AppState** (`crates/telegrab/src/state.rs`) is the HTTP-side DI container — `PgPool`, `Arc<QueueState>`, `HttpClientManager`, shutdown handle and storage paths. Built via `AppState::build(&Settings)`.
- **TaskContext** (`crates/telegrab-task/src/lib.rs`) mirrors the fields the workers need, decoupled from the server; `main.rs` builds it from AppState and passes it to `telegrab_task::{start_background_workers, start_auto_cleanup_task, setup_fs_monitor}`.
- **QueueState** (`crates/telegrab-task/src/queue.rs`) wraps `VecDeque<Task>` (pending) + `DashMap` (store/active) + `broadcast::Sender<QueueEvent>` (GraphQL subscription). Workers dequeue, mark active (RAII `ActiveTaskGuard` survives panics), process, then publish final state.
- **Graceful shutdown** (`telegrab-core/runtime/graceful.rs`) uses a `TaskGuard` RAII guard. While any guard is alive, shutdown is blocked (max 30s wait).
- **GraphQL layer** uses async-graphql with DataLoaders (LRU 1000) for album/image/tag batch loading; SDL is exported at `GET /graphql/schema`. **REST CRUD was removed in M1** — the HTTP surface is `/graphql` (+ GraphiQL + `/graphql/ws`), `/opds/*`, `/api/health`, `/resource/*`.
- **`telegrab-db`** provides repository functions (plain async fns taking `&PgPool`). No trait abstraction.
- **`telegrabber`** shares `telegrab-core` (fetch + archive) but has no database dependency.

## Exit logging

`telemetry::install_panic_hook()` is installed first thing in `main`; panics
always log message + location + filtered backtrace to stderr (journald).
`main` returns `ExitCode` and logs every exit path (config errors, AppState
build failures, application task outcome). Do not bypass it with `expect` on
startup paths — return errors instead.

## Configuration

YAML files in `configuration/`. `APP_ENVIRONMENT` env var selects the file (defaults to `local` → `configuration/local.yaml`). `base.yaml` is always loaded first. Environment variables prefixed with `APP` and `__` separator override YAML values (e.g. `APP_DATABASE__HOST`).

Key settings: `worker.count` (0 = CPU count), `database.auto_migrate`, `pic_dir`/`cbz_dir`.

## Allocator

`telegrab` uses `mimalloc` with the `secure` feature (encrypted free lists, guard pages). `telegrabber` uses the system allocator.

> AI生成
