#!/usr/bin/env bash
# Sync web/schema.graphql from the server's GraphQL schema (single source of truth).
# Usage: ./scripts/sync-schema.sh   (from the repo root)
set -eo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

cd "$REPO_ROOT/server"
cargo run --quiet --bin export-schema > "$REPO_ROOT/web/schema.graphql"

echo "synced $REPO_ROOT/web/schema.graphql"

if [ "${1:-}" = "--relay" ]; then
  cd "$REPO_ROOT/web"
  pnpm relay
  echo "relay artifacts regenerated"
fi
