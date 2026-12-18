# Aplikasi Manajemen Tugas dan Belajar Mahasiswa

Dokumentasi baseline proyek **Web Application** yang telah diselaraskan menuju arsitektur **Full-Stack Next.js + React + TypeScript Modular Monolith**.

## Status baseline

- **Status saat ini:** **Phase 1 (`1A–1H`) s.d. Phase 9 (`9A–9D`, `CP-9`) SELESAI (`v2.1.0`, 2026-12-01)** — Seluruh fitur Next.js Modular Monolith, stateful Better Auth MySQL (`auth_sessions`, `auth_accounts`, `auth_verifications`), optimasi batch query bebas N+1, cutover *zero-data-loss* (drop 7 tabel infra Laravel + paritas 12 tabel domain 100%), manifest deployment VM OCI (`deploy/`), serta seluruh suite pengujian (`lint`, `typecheck`, `db:verify-diff`, `8/8` unit, `8/8` integration, `next build`, dan `12/12` Playwright E2E + `@axe-core/playwright` `0 violations` WCAG 2.2 AA) telah lulus.
- **Platform:** Web Application saja (`Next.js Modular Monolith`, akses database **Server-side only**).
- **Deployment target:** Satu VM Oracle Cloud Infrastructure (OCI) untuk Nginx, Node.js `22 LTS` (Next.js App + BullMQ Worker), Redis `8`, dan MySQL `8.4 LTS`.

## Tech stack baseline (Disetujui & Terverifikasi v2.1.0)

| Kategori | Komponen | Teknologi & Versi Terkunci |
|---|---|---|
| **1. Core Stack** | Framework, UI, Bahasa, Runtime, CSS, Icons | Next.js `15.5.29` (App Router), React `19.3.1`, TypeScript `5.9.3`, Node.js `22 LTS` (`v22.23.5`), Bootstrap `5.3.9` (`5.x`), Bootstrap Icons `1.13.2` |
| **2. Backend & Database** | Server, DB, ORM, Adapter, Migration, Validation | Next.js `15.5.29` (Modular Monolith, Server-side only), MySQL `8.4 LTS` (`8.4.13`, `InnoDB`, `utf8mb4`), Prisma `7.10.1`, `@prisma/adapter-mariadb@7.10.1`, Prisma Migrate `7.x`, Zod `4.6.7` (`^4.5.4`) |
| **3. Auth & Authorization** | Auth, Login, Session, Hash, Authz, Roles | Better Auth `1.7.29`, plugin `username()`, Stateful Database Session (`auth_sessions`, `auth_accounts`, `auth_verifications`, `generateId: "serial"`, `User.id @map("id_user")`), `bcryptjs 3.0.3` (`$2y$12$` legacy & `$2b$12$` baru), Role Guard + Policy Layer (`mahasiswa`, `guru_dosen`, `admin`) |
| **4. Background & Cache** | Cache, Queue, Scheduler, OS Cron | Redis `8` (`8.0.6`, `noeviction`), BullMQ `6.7.10` (`ioredis 6.1.0`), BullMQ Job Scheduler (`upsertJobScheduler`), Linux Cron |
| **5. Testing & QA** | Unit, Integration, E2E, Type Check, Lint | Vitest `5.1.2` (Unit & Integration), Playwright `1.65.1` + `@axe-core/playwright` (E2E & A11y), TypeScript `5.9.3` (`tsc --noEmit`), ESLint `9.39.5` |

## Struktur dokumentasi

```text
project/
├── README.md
└── docs/
    ├── 00_PROJECT_OVERVIEW.md      # Identitas, gambaran & baseline teknologi (v2.1.0)
    ├── 01_PRD.md                   # Kebutuhan produk & aturan bisnis (v2.1.0)
    ├── 02_SRS.md                   # Persyaratan fungsional & nonfungsional (v2.1.0)
    ├── 03_UI_UX_SPECIFICATION.md   # Desain UX, navigasi & inventaris halaman (v2.1.0)
    ├── 04_DESIGN_SYSTEM.md         # Design tokens & aturan visual Bootstrap 5.3.9 (v2.1.0)
    ├── 05_COMPONENT_LIBRARY.md     # Komponen antarmuka React/Next.js (v2.1.0)
    ├── 06_DATABASE_DESIGN.md       # Desain database MySQL 8.4 & Prisma 7.10.1 (v2.1.0)
    ├── 07_SYSTEM_ARCHITECTURE.md   # Arsitektur Next.js Modular Monolith (v2.1.0)
    ├── 08_API_SPECIFICATION.md     # Kontrak REST API Next.js & App Routes (v2.1.0)
    ├── 09_TESTING_STRATEGY.md      # Strategi pengujian Vitest 5.1.2 & Playwright 1.65.1 (v2.1.0)
    ├── 10_IMPLEMENTATION_PLAN.md   # Rencana fase migrasi & implementasi revisi (v2.1.0)
    ├── 11_DEMO_DEPLOYMENT.md       # Panduan deployment VM OCI, cutover & rollback runbook (v2.1.0)
    ├── 12_AI_PROMPT_LOG.md         # Log prompt AI historis (arsip historis)
    ├── 13_TECHNICAL_REPORT.md      # Laporan teknis & serah terima operasional (v2.1.0)
    ├── 14_SCREENSHOT_CHECKLIST.md  # Checklist screenshot bukti tugas (arsip historis)
    ├── 15_LEGACY_AUDIT_REPORT.md   # Laporan Audit Phase 1A–1E & Status 1F–1H (v2.1.0)
    ├── 16_BASELINE_TECHNICAL_VALIDATION.md # Validasi Empiris Phase 1G (v2.1.0)
    ├── 17_LAPORAN_INTEGRASI_API.md # Laporan Integrasi API Eksternal + Sistem Pakar
    └── LAPORAN_INTEGRASI_API.pdf   # Versi PDF Laporan Integrasi API
```

## Menjalankan server & pengujian API (Lokal)

### 1. Prasyarat layanan (MySQL `8.4` & Redis `8`)
Pastikan container MySQL dan service Redis sudah aktif:

```bash
docker start db-akademik-mysql
redis-cli ping   # harus merespons: PONG
```

### 2. Instalasi & persiapan environment
```bash
cd project
cp .env.example .env   # sesuaikan DATABASE_URL, REDIS_URL, BETTER_AUTH_SECRET
npm install
npm run db:generate
npx prisma migrate deploy
npm run db:seed
```

### 3. Menghidupkan server aplikasi

- **Mode Development (hot reload):**
  ```bash
  npm run dev
  ```
- **Mode Production Lokal (disarankan untuk uji E2E & Bruno):**
  ```bash
  npm run build
  npm run start
  ```
- **Worker & Scheduler BullMQ (terminal terpisah, opsional untuk notifikasi terjadwal):**
  ```bash
  npm run worker:start
  ```

Setelah server hidup di `http://127.0.0.1:3000`, verifikasi koneksi database dan Redis lewat:
```bash
curl -s http://127.0.0.1:3000/api/health
```

### 4. Pengujian API via Bruno & JWT Bearer
- Buka folder koleksi `project/bruno/` di aplikasi **Bruno** dan pilih environment **`local`** (`baseUrl: http://127.0.0.1:3000/api`).
- Jalankan request **`JWT-01 Login Mahasiswa (mhs1)`** (atau `JWT-02` untuk dosen / `JWT-07` untuk admin); `accessToken` dan `refreshToken` otomatis tersimpan ke environment untuk seluruh 72 request CRUD, Planner & Sistem Pakar, dan Integrasi API.
- Endpoint autentikasi JWT:
  - `POST /api/auth/jwt/login` — terbitkan `accessToken` (15 menit) & `refreshToken` (7 hari)
  - `POST /api/auth/jwt/refresh` — rotasi token baru
  - `POST /api/auth/jwt/logout` — cabut `accessToken` & `refreshToken` di Redis

### 5. Perintah verifikasi kualitas
```bash
npm run lint && npm run typecheck
npm run test:unit
npm run test:integration
npm run test:e2e
```

## Skrip operasional & artefak deployment (Phase 9)

- **Manifest OCI VM (`deploy/`):** `deploy/nginx/manajemen-tugas.conf`, `deploy/systemd/{nextjs-web,bullmq-worker}.service`, `deploy/pm2/ecosystem.config.cjs`, `deploy/redis/redis-production.conf`, `deploy/cron/manajemen-tugas.cron`, `deploy/oci/provision-vm.sh`, dan `.env.production.example`.
- **Worker & Scheduler:** `npm run worker:start` (`scripts/worker.mjs`) dan `npm run scheduler:sync` (`scripts/scheduler-sync.mjs`).
- **Backup, Hygiene & Cutover:** `npm run db:backup`, `npm run db:restore`, `npm run db:seed`, `npm run cutover:hygiene`, `npm run cutover:migrate-auth`, dan `npm run cutover:verify-parity`.

## Gambaran proyek & peran pengguna

Aplikasi Manajemen Tugas dan Belajar Mahasiswa membantu mahasiswa, dosen/guru, dan administrator mengelola tugas akademik, mata kuliah, progres belajar, notifikasi, serta aktivitas pembelajaran dalam satu platform:

- **Mahasiswa** — registrasi mandiri, mengelola tugas personal, memperbarui progres tugas akademik, mencatat aktivitas belajar, dan membaca notifikasi.
- **Dosen/Guru** — mengelola nama mata kuliah yang diampu, membuat dan menutup tugas akademik, memantau serta mengoreksi progres mahasiswa dengan pencatatan aktor.
- **Administrator** — mengelola akun mahasiswa dan dosen (termasuk arsip/restore dan temporary password), master mata kuliah, enrollment, serta monitoring akademik secara read-only.

## Aturan tata kelola & bisnis yang dipertahankan

Seluruh keputusan bisnis (`USER-DECIDED`, `REC-01` s.d. `REC-14`, `PRD-TBD-016` s.d. `025`) dari baseline sebelumnya tetap dipertahankan sepenuhnya pada target Next.js, termasuk:
- Pemisahan privasi data personal Mahasiswa (tidak dapat diakses Dosen/Admin).
- Distribusi progres tugas akademik yang idempotent + late enrollment + post-close lock.
- Arsip akun (soft archive + nonaktif) dan restore tanpa backfill progres.
- Optimistic locking (`row_version`) pada entitas yang dapat diedit bersamaan.
- Notifikasi in-app (distribusi, deadline H-1, aktivitas belajar 60 menit sebelum mulai) dengan dedup `(id_user, dedup_key)` dan retensi 90 hari.
- Kebijakan `404` untuk resource milik pengguna lain (`REC-12`) dan `403` untuk pelanggaran role.

## Referensi kode legacy (Baseline Laravel)

Arsip kode sumber Laravel 12 (`legacy-laravel/`) telah dihapus setelah seluruh migrasi dan cutover Phase 9 (`CP-9`) selesai. Rincian hasil audit repository, skema database MySQL, komponen UI Blade, matriks pengujian (135 test PHPUnit + Playwright), dan matriks migrasi tetap terdokumentasi di `docs/15_LEGACY_AUDIT_REPORT.md`.

## Riwayat versi dokumentasi

| Versi | Tanggal | Status | Ringkasan |
|---|---|---|---|
| 1.0.0 – 1.10.0 | 2026-11-14 s.d. 2026-11-19 | Baseline Legacy | Perancangan, implementasi Phase 2–8, dan pengujian pada Laravel 12 + Blade + Bootstrap 5.3 + MySQL 8.4 (134 Feature test lulus). |
| 2.0.0 | 2026-11-27 | Phase 1 — Audit & Realignment | Audit menyeluruh sistem legacy (Phase 1A–1E) dan penyelarasan dokumen proyek (Phase 1F) menuju Next.js + Prisma + Better Auth + BullMQ. |
| 2.1.0 | 2026-11-29 | Phase 1H — Validated Stack & Revised Phases | Penguncian tech stack 5 kategori (Next.js `15.5.29`, React `19.3.1`, TS `5.9.3`, Node.js `22 LTS`, Bootstrap `5.3.9`, Bootstrap Icons `1.13.2`, MySQL `8.4 LTS`, Prisma `7.10.1`, Zod `4.6.7`, Better Auth `1.7.29`, `bcryptjs 3.0.3`, Redis `8`, BullMQ `6.7.10`, Vitest `5.1.2`, Playwright `1.65.1`) berdasarkan uji empiris & revisi pembagian Phase `1–9` (`2C` vs `3`). |
