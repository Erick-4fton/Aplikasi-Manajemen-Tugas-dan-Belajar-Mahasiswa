#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

if [[ $# -lt 1 ]]; then
  echo "Pemakaian: bash scripts/db-restore.sh <backup-sql-file> [--target-db <db_name> | --confirm-overwrite]" >&2
  exit 1
fi

BACKUP_FILE="$1"
shift

TARGET_DB=""
CONFIRM_OVERWRITE="false"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --target-db)
      TARGET_DB="${2:-}"
      shift 2
      ;;
    --confirm-overwrite)
      CONFIRM_OVERWRITE="true"
      shift
      ;;
    *)
      echo "Argumen tidak dikenal: $1" >&2
      exit 1
      ;;
  esac
done

if [[ ! -f "${BACKUP_FILE}" ]]; then
  echo "ERROR: File backup tidak ditemukan: ${BACKUP_FILE}" >&2
  exit 1
fi

if [[ -f "${BACKUP_FILE}.sha256" ]]; then
  (cd "$(dirname "${BACKUP_FILE}")" && sha256sum -c "$(basename "${BACKUP_FILE}.sha256")")
fi

if [[ -z "${DATABASE_URL:-}" && -f "${PROJECT_DIR}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${PROJECT_DIR}/.env"
  set +a
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL tidak ditemukan." >&2
  exit 1
fi

read -r DB_HOST DB_PORT DB_USER DB_PASS DB_NAME < <(
  node -e '
    const u = new URL(process.env.DATABASE_URL);
    console.log(
      u.hostname || "127.0.0.1",
      u.port || "3306",
      decodeURIComponent(u.username || ""),
      decodeURIComponent(u.password || ""),
      u.pathname.replace(/^\//, "")
    );
  '
)

DEST_DB="${TARGET_DB:-${DB_NAME}}"

if [[ "${DEST_DB}" == "${DB_NAME}" && "${CONFIRM_OVERWRITE}" != "true" ]]; then
  echo "ERROR: Restore ke database utama '${DB_NAME}' membutuhkan flag --confirm-overwrite." >&2
  exit 1
fi

export MYSQL_PWD="${DB_PASS}"
mysql --host="${DB_HOST}" --port="${DB_PORT}" --user="${DB_USER}" -e "CREATE DATABASE IF NOT EXISTS \`${DEST_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql --host="${DB_HOST}" --port="${DB_PORT}" --user="${DB_USER}" "${DEST_DB}" < "${BACKUP_FILE}"
unset MYSQL_PWD

echo "Restore selesai ke database '${DEST_DB}' dari '${BACKUP_FILE}'."

