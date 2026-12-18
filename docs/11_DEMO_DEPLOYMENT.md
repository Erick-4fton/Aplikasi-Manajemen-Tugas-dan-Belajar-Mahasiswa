# 11 — PANDUAN DEPLOYMENT VM OCI, CUTOVER & ROLLBACK RUNBOOK

| Metadata | Value |
|---|---|
| Document ID | DOC-11 |
| Version | 2.1.0 |
| Status | Production & Staging Operational Runbook (`CP-9` Selesai) |
| Target Stack | Next.js `15.5.29`, React `19.3.1`, TypeScript `5.9.3`, Node.js `22 LTS`, Prisma `7.10.1`, MySQL `8.4 LTS`, Redis `8` (`8.0.6`), BullMQ `6.7.10`, Nginx |

---

## 1. Arsitektur Deployment VM OCI

Aplikasi dijalankan dengan arsitektur **Modular Monolith** pada satu VM Oracle Cloud Infrastructure (OCI) Ubuntu 24.04 LTS:

- **Nginx (`deploy/nginx/manajemen-tugas.conf`)**: Reverse proxy HTTPS (TLS 1.2/1.3), redirect HTTP → HTTPS, HSTS, dan *security headers*.
- **`nextjs-web` (`deploy/systemd/nextjs-web.service`)**: Next.js `15.5.29` production server (`npm run start` di `127.0.0.1:3000`).
- **`bullmq-worker` (`deploy/systemd/bullmq-worker.service`)**: Worker & BullMQ `6.7.10` Job Scheduler (`npm run worker:start`).
- **Redis `8` (`deploy/redis/redis-production.conf`)**: Terikat di `127.0.0.1:6379` dengan `protected-mode yes`, `maxmemory-policy noeviction`, `appendonly yes`, dan `requirepass`.
- **MySQL `8.4 LTS`**: `InnoDB`, `utf8mb4`, koneksi TLS produksi (`?ssl=true` pada `DATABASE_URL`).
- **Linux Cron (`deploy/cron/manajemen-tugas.cron`)**: Backup harian pukul `01:30` WIB dan sinkronisasi scheduler BullMQ setiap 15 menit.
- **Alternatif PM2**: `deploy/pm2/ecosystem.config.cjs`.

---

## 2. Provisioning VM OCI Baru (`9A`)

```bash
# 1. Jalankan script provisioning idempotent sebagai root
sudo APP_DIR=/opt/manajemen-tugas DOMAIN=tugas.example.ac.id bash project/deploy/oci/provision-vm.sh

# 2. Terbitkan sertifikat TLS Let's Encrypt
sudo certbot --nginx -d tugas.example.ac.id

# 3. Siapkan environment produksi (jangan commit ke Git)
cp project/.env.production.example /opt/manajemen-tugas/.env
# Isi DATABASE_URL (?ssl=true), REDIS_URL, BETTER_AUTH_SECRET (>=32 karakter), APP_URL, BETTER_AUTH_URL

# 4. Install dependencies & build aplikasi
cd /opt/manajemen-tugas/project
npm ci
npm run db:generate
npm run build
```

> **Catatan keamanan:** Hanya port `22` (SSH terbatas), `80` (ACME/redirect), dan `443` (HTTPS) yang dibuka di UFW/OCI Security List. Port MySQL (`3306`) dan Redis (`6379`) wajib tetap private (`127.0.0.1`).

---

## 3. Prosedur Zero-Data-Loss Cutover (`Replace` Strategy, `9B–9C`)

Jalankan urutan berikut pada window maintenance saat beralih dari baseline Laravel ke Next.js:

```bash
cd /opt/manajemen-tugas/project

# 1. Backup penuh MySQL + checksum SHA-256
npm run db:backup -- pre-cutover

# 2. Simpan snapshot jumlah baris 12 tabel domain
npm run cutover:verify-parity -- --snapshot backups/pre-cutover-parity.json

# 3. Audit & bersihkan anomali data legacy (dry-run lalu apply)
npm run cutover:hygiene -- --dry-run
npm run cutover:hygiene -- --apply

# 4. Tandai baseline migration jika database sudah memiliki skema legacy
npx prisma migrate resolve --applied 0001_baseline

# 5. Terapkan migrasi 0002 (tabel auth_* + kolom Better Auth) & 0003 (drop 7 tabel infra Laravel)
npx prisma migrate deploy
npm run db:generate

# 6. Migrasi idempotent kredensial users.password -> auth_accounts (hash $2y$12$ tetap utuh)
npm run cutover:migrate-auth

# 7. Sinkronkan data referensi (Prioritas, StatusTugas, StatusBelajar)
npm run db:seed

# 8. Verifikasi paritas 100% pada 12 tabel domain + 0 anomali + 0 tabel infra Laravel tersisa
npm run cutover:verify-parity -- --compare backups/pre-cutover-parity.json
npm run db:verify-diff
```

---

## 4. Aktivasi Layanan & Verifikasi Pasca-Cutover (`9D`)

```bash
# Jalankan worker smoke check & sinkronisasi scheduler BullMQ
node scripts/worker.mjs --smoke
npm run scheduler:sync

# Aktifkan layanan systemd produksi
sudo systemctl restart nextjs-web bullmq-worker
sudo systemctl status nextjs-web bullmq-worker

# Cek health endpoint publik & lokal
curl -fsS https://tugas.example.ac.id/api/health
```

Jika belum ada akun Admin awal pada database baru:

```bash
npm run admin:create -- --username admin --password "<password-kuat>"
```

---

## 5. Prosedur Backup & Rollback (`db:backup` / `db:restore`)

| Operasi | Perintah | Catatan |
|---|---|---|
| **Backup manual/terjadwal** | `npm run db:backup -- <label>` | Menghasilkan `backups/backup-<label>-<timestamp>.sql` + `.sha256` menggunakan `--single-transaction --routines --triggers --no-tablespaces`. |
| **Drill restore ke DB terpisah** | `npm run db:restore -- backups/<file>.sql --target-db db_rollback_drill` | Memverifikasi checksum `.sha256` sebelum restore; user DB membutuhkan hak `CREATE DATABASE` pada DB drill. |
| **Rollback penuh ke DB utama** | `npm run db:restore -- backups/<file>.sql --confirm-overwrite` | Hentikan `nextjs-web` & `bullmq-worker` terlebih dahulu, restore dump pre-cutover, lalu aktifkan kembali rilis kode sebelumnya. |

---

## 6. Simulasi Lokal / Staging

Untuk pengujian lokal/staging di workstation developer:
1. Gunakan `.env` lokal dengan `DATABASE_URL` non-TLS (`?allowPublicKeyRetrieval=true`) dan `REDIS_URL="redis://127.0.0.1:6379"`.
2. Jalankan `npm run build && npm run start` serta `npm run worker:start` di terminal terpisah.
3. Jalankan `npm run test:unit`, `npm run test:integration`, `npm run test:e2e`, dan `npm run test:load` sebelum promosi ke produksi OCI.

---

## 7. Integrasi Cloudflare Tunnel (`cloudflared`) — Opsional Tanpa Ekspos Port Publik

Sebagai alternatif atau pelengkap reverse proxy Nginx pada VM OCI, aplikasi dapat diekspos secara aman melalui **Cloudflare Tunnel** (`deploy/cloudflare/cloudflared-config.yml` & `deploy/cloudflare/cloudflared.service`) agar memperoleh **HTTPS otomatis, CDN, WAF, dan proteksi DDoS** tanpa membuka port `80`/`443` di OCI Security List:

- **Mode Demo Cepat (Tanpa Custom Domain / Zones = 0):**
  ```bash
  cloudflared tunnel --url http://127.0.0.1:3000
  ```
- **Mode Produksi (Named Tunnel dengan Custom Domain di Cloudflare DNS):**
  1. Buat tunnel via Cloudflare CLI (`npx --yes cf@latest tunnels create manajemen-tugas-oci`) dan arahkan DNS CNAME domain ke `<TUNNEL_UUID>.cfargotunnel.com`.
  2. Salin `deploy/cloudflare/cloudflared-config.yml` ke `/etc/cloudflared/config.yml` atau simpan `CLOUDFLARE_TUNNEL_TOKEN` di `/etc/cloudflared/tunnel.env`.
  3. Aktifkan unit `systemd`: `sudo cp deploy/cloudflare/cloudflared.service /etc/systemd/system/ && sudo systemctl enable --now cloudflared`.

---

## 8. CI/CD Pipeline, Monitoring, Observability & Pemeliharaan Berkala

- **CI/CD Otomatis (`.github/workflows/ci.yml`):** Setiap *push* ke `main` dan *pull request* otomatis menjalankan **Job 1** (`Node.js 22 LTS` → `npm ci` → `prisma validate` & `generate` → `eslint` → `tsc --noEmit` → `vitest unit` → `next build`) diikuti **Job 2** (*Integration Tests* pada container service `mysql:8.4` & `redis:8` terisolasi).
- **Monitoring & Observability:**
  - Endpoint `GET /api/health` melaporkan status koneksi MySQL & Redis beserta metrik real-time `observability: { uptimeSeconds, dbLatencyMs, redisLatencyMs, memoryMb: { rss, heapUsed, heapTotal } }` untuk dipantau oleh uptime monitor (UptimeRobot / Cloudflare Health Checks / Prometheus exporter).
  - Seluruh error server dan kegagalan job BullMQ dicatat dalam format JSON terstruktur melalui `src/lib/logger.ts` (bebas kebocoran password/token) yang mudah diarahkan ke `journald`, Sentry, atau Datadog log collector.
- **Jadwal Pemeliharaan Berkala:**
  - **Harian (Otomatis):** Backup MySQL + checksum SHA-256 (`scripts/db-backup.sh`) dan cleanup notifikasi `> 90 hari` via BullMQ `02:00 WIB`.
  - **Bulanan:** Audit keamanan dependensi (`npm audit`), pembaruan patch OS Ubuntu/Nginx/Node 22 LTS, evaluasi indeks slow query MySQL, serta iterasi pengembangan backlog `v2.3+` kembali ke Tahap 1 PRD.
