#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
LABEL="${1:-manual}"
BACKUP_DIR="${PROJECT_DIR}/backups"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
OUT_FILE="${BACKUP_DIR}/backup-${LABEL}-${TIMESTAMP}.sql"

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

mkdir -p "${BACKUP_DIR}"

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

export MYSQL_PWD="${DB_PASS}"
mysqldump \
  --host="${DB_HOST}" \
  --port="${DB_PORT}" \
  --user="${DB_USER}" \
  --no-tablespaces \
  --single-transaction \
  --routines \
  --triggers \
  --hex-blob \
  "${DB_NAME}" > "${OUT_FILE}"
unset MYSQL_PWD

sha256sum "${OUT_FILE}" > "${OUT_FILE}.sha256"
SIZE_BYTES="$(wc -c < "${OUT_FILE}" | tr -d ' ')"
CHECKSUM="$(cut -d ' ' -f1 "${OUT_FILE}.sha256")"

echo "Backup selesai:"
echo "  File     : ${OUT_FILE}"
echo "  Size     : ${SIZE_BYTES} bytes"
echo "  SHA-256  : ${CHECKSUM}"
