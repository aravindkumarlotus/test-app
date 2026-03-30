#!/bin/bash
# Hibacu — PostgreSQL Backup Script
# Run via cron: 0 2 * * * /home/ubuntu/Hibacu/scripts/backup.sh

set -e

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/var/backups/hibacu"
RETENTION_DAYS=30
DB_NAME="hibacu"
DB_USER="hibacu"

mkdir -p "$BACKUP_DIR"

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

log "Starting PostgreSQL backup..."

BACKUP_FILE="${BACKUP_DIR}/hibacu_${TIMESTAMP}.sql.gz"
PGPASSWORD="${DB_PASSWORD}" pg_dump -h localhost -U "$DB_USER" -d "$DB_NAME" | gzip > "$BACKUP_FILE"

if [ -f "$BACKUP_FILE" ]; then
    SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
    log "Backup created: $BACKUP_FILE (Size: $SIZE)"
else
    log "ERROR: Backup failed"
    exit 1
fi

log "Verifying backup..."
if gunzip -t "$BACKUP_FILE" 2>/dev/null; then
    log "Backup verified successfully"
else
    log "ERROR: Backup verification failed"
    exit 1
fi

log "Cleaning up old backups (retention: $RETENTION_DAYS days)..."
find "$BACKUP_DIR" -name "hibacu_*.sql.gz" -mtime +$RETENTION_DAYS -delete

log "Listing recent backups:"
ls -lh "${BACKUP_DIR}"/hibacu_*.sql.gz | tail -5

log "Backup completed successfully"
