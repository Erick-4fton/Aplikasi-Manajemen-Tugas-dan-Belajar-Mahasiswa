#!/usr/bin/env bash
set -euo pipefail

# Idempotent OCI VM Provisioning Script (Ubuntu 24.04 LTS)
# Menyiapkan UFW, Node.js 22 LTS, Nginx, Certbot, Redis 8 (noeviction), dan MySQL 8.4 LTS.

APP_DIR="${APP_DIR:-/opt/manajemen-tugas}"
DOMAIN="${DOMAIN:-tugas.example.ac.id}"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Jalankan script ini sebagai root (sudo)."
  exit 1
fi

apt-get update -y
apt-get install -y ca-certificates curl gnupg lsb-release ufw nginx certbot python3-certbot-nginx mysql-client

# 1. Firewall UFW (hanya 22, 80, 443)
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# 2. Node.js 22 LTS
if ! command -v node >/dev/null 2>&1 || [[ "$(node -v)" != v22.* ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

# 3. Redis 8 & kebijakan noeviction
if ! command -v redis-server >/dev/null 2>&1; then
  apt-get install -y redis-server
fi
mkdir -p /etc/redis/redis.conf.d
cp "${APP_DIR}/project/deploy/redis/redis-production.conf" /etc/redis/redis.conf.d/manajemen-tugas.conf
systemctl enable redis-server
systemctl restart redis-server

# 4. Nginx reverse proxy
cp "${APP_DIR}/project/deploy/nginx/manajemen-tugas.conf" "/etc/nginx/sites-available/${DOMAIN}.conf"
ln -sf "/etc/nginx/sites-available/${DOMAIN}.conf" "/etc/nginx/sites-enabled/${DOMAIN}.conf"
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable nginx
systemctl reload nginx

# 5. Systemd services & Linux Cron
cp "${APP_DIR}/project/deploy/systemd/nextjs-web.service" /etc/systemd/system/nextjs-web.service
cp "${APP_DIR}/project/deploy/systemd/bullmq-worker.service" /etc/systemd/system/bullmq-worker.service
cp "${APP_DIR}/project/deploy/cron/manajemen-tugas.cron" /etc/cron.d/manajemen-tugas
chmod 0644 /etc/cron.d/manajemen-tugas

systemctl daemon-reload
systemctl enable nextjs-web bullmq-worker

echo "Provisioning OCI VM selesai. Lengkapi ${APP_DIR}/.env dan sertifikat TLS sebelum start service."

