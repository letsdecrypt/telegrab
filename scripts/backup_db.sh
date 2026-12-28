#!/usr/bin/env bash
# Back up the telegrab PostgreSQL database (custom-format pg_dump).
#
# Configuration via environment:
#   DATABASE_URL             libpq connection URL (or use PGHOST/PGUSER/PGDATABASE/PGPASSWORD)
#   BACKUP_DIR               default /var/backups/telegrab
#   BACKUP_RETENTION_DAYS    default 14
#   BACKUP_RETENTION_COUNT   default 14
set -Eeuo pipefail
umask 077

BACKUP_DIR="${BACKUP_DIR:-/var/backups/telegrab}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
RETENTION_COUNT="${BACKUP_RETENTION_COUNT:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET="$BACKUP_DIR/telegrab-$TIMESTAMP.dump"
TMP="$TARGET.tmp"

log() {
    printf '[telegrab-backup] %s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"
}

mkdir -p "$BACKUP_DIR"
exec 9>"$BACKUP_DIR/.backup.lock"
if ! flock -n 9; then
    log "another backup is already running; exiting"
    exit 1
fi

cleanup() {
    rm -f "$TMP"
}
trap cleanup EXIT

# Clean up stale temp files from interrupted runs.
find "$BACKUP_DIR" -maxdepth 1 -name 'telegrab-*.dump.tmp' -mmin +60 -delete 2>/dev/null || true

log "starting backup -> $TARGET"
if [ -n "${DATABASE_URL:-}" ]; then
    pg_dump --format=custom --no-owner --file="$TMP" "$DATABASE_URL"
else
    pg_dump --format=custom --no-owner --file="$TMP"
fi

# Verify the dump archive can be listed before publishing it.
pg_restore --list "$TMP" >/dev/null
mv -f "$TMP" "$TARGET"
log "backup completed: $(du -h "$TARGET" | cut -f1) $TARGET"

# Prune old backups by age, keeping at least one recent backup.
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'telegrab-*.dump' \
    -mtime +"$RETENTION_DAYS" -delete 2>/dev/null || true

# Prune by count (oldest first).
mapfile -t FILES < <(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'telegrab-*.dump' -printf '%T@ %p\n' | sort -n | awk '{ $1=""; sub(/^ /, ""); print }')
if [ "${#FILES[@]}" -gt "$RETENTION_COUNT" ]; then
    REMOVE_COUNT=$(( ${#FILES[@]} - RETENTION_COUNT ))
    for ((i = 0; i < REMOVE_COUNT; i++)); do
        rm -f -- "${FILES[$i]}"
    done
fi

log "retention done (days=$RETENTION_DAYS, count=$RETENTION_COUNT)"
