# LAPORAN TEKNIS & SERAH TERIMA OPERASIONAL (POST-CUTOVER)

## Aplikasi Manajemen Tugas dan Belajar Mahasiswa

| Metadata | Nilai |
|---|---|
| Nama aplikasi | Manajemen Tugas dan Belajar Mahasiswa |
| Platform | Web Application (Next.js Modular Monolith) |
| Versi aplikasi | `2.2.0` (Seluruh 7 Tahap SDLC & `CP-1` s.d. `CP-9` selesai) |
| Framework & UI | Next.js `15.5.29` (App Router), React `19.3.1`, TypeScript `5.9.3`, Bootstrap `5.3.9`, Bootstrap Icons `1.13.2` |
| Database & ORM | MySQL `8.4 LTS` (`8.4.13`, `InnoDB`, `utf8mb4`), Prisma `7.10.1` (`@prisma/adapter-mariadb`) |
| Autentikasi & Validasi | Better Auth `1.7.29` (`username()`, stateful `auth_sessions`/`auth_accounts`/`auth_verifications`), `bcryptjs 3.0.3`, Zod `4.6.7` |
| Queue & Cache | Redis `8` (`8.0.6`, `noeviction`), BullMQ `6.7.10` (`ioredis 6.1.0`), Linux Cron |
| Target Produksi | Satu VM OCI (Nginx HTTPS, `nextjs-web`, `bullmq-worker`, Redis `8`, MySQL `8.4 LTS`) |
| Tanggal Laporan | 1 Desember 2026 |

---

## 1. Ringkasan Eksekutif

Migrasi penuh dari baseline legacy Laravel 12 ke **Next.js `15.5.29` + React `19.3.1` + TypeScript `5.9.3` Modular Monolith** telah diselesaikan melalui **Phase 1 hingga Phase 9 (`CP-1` s.d. `CP-9`)**. Seluruh fitur untuk tiga peran (**Mahasiswa**, **Guru/Dosen**, dan **Admin**), kebijakan otorisasi dua lapis (`Role Guard + Policy Layer`), *optimistic locking* (`row_version`), notifikasi terdeduplikasi via **BullMQ `6.7.10` + Redis `8`**, audit aksesibilitas **WCAG 2.2 AA (`0 violations`)**, serta **Zero-Data-Loss Cutover (`Replace` strategy)** telah diverifikasi.

---

## 2. Arsitektur Sistem

```mermaid
flowchart TB
    INTERNET[Internet] --> FW[OCI Security List / UFW :80 :443]
    FW --> N[Nginx HTTPS + Security Headers]
    N --> NX[Node.js 22 LTS: Next.js 15.5.29 :3000]
    WRK[Node.js 22 LTS: BullMQ Worker + Job Scheduler]
    RD[(Redis 8.0.6 127.0.0.1:6379 - noeviction)]
    DB[(MySQL 8.4 LTS - db_manajemen_akademik)]

    NX --> DB
    NX --> RD
    WRK <--> RD
    WRK --> DB
```

### Lapisan Aplikasi (`src/`)
- **`src/app/`**: App Router pages (`/` publik, `(auth)/`, `(authenticated)/` untuk Mahasiswa, Guru/Dosen, Admin, halaman `404` `not-found.tsx`) dan REST API Route Handlers (`/api/...` termasuk `/api/health` dan `/api/auth/[...all]`).
- **`src/modules/`**: Modul domain Modular Monolith (`auth`, `accounts`, `courses`, `enrollments`, `personal-tasks`, `study-activities`, `academic-tasks`, `notifications`, `dashboard`), masing-masing memiliki `schemas.ts` (Zod `4.6.7`), `policy.ts`, dan `service.ts`.
- **`src/jobs/`**: Koneksi BullMQ `6.7.10` (`maxRetriesPerRequest: null`), queue `notifications`, worker (`notifications-dispatch`, `notifications-cleanup`, `academic-task-assigned`), dan scheduler `upsertJobScheduler` (`Asia/Jakarta`).
- **`src/lib/`**: `prisma.ts`, `auth.ts`, `auth-prisma-bridge.ts` (stateful MySQL `auth_sessions`, `auth_accounts`, `auth_verifications`), `session.ts`, `rate-limit.ts`, `origin.ts`, `timezone.ts`, `serializer.ts`, dan `logger.ts`.

---

## 3. Hasil Cutover Zero-Data-Loss & Paritas Database (Phase 9)

Eksekusi cutover pada `db_manajemen_akademik` telah dijalankan dengan urutan aman:

1. **Backup Pre-Cutover:** `backups/backup-pre-cutover-20261201-134757.sql` (`59.868` bytes, `19` tabel ter-dump, checksum SHA-256 terverifikasi `OK`).
2. **Data Hygiene (`npm run cutover:hygiene -- --apply`):** Memperbaiki `2` anomali tugas akademik warisan `DemoDataSeeder` (`id_tugas = 1, 2` agar `id_mahasiswa_pemilik = NULL`, `id_status = NULL`, dan `id_user` milik dosen) serta `2` anomali `notifikasi.dedup_key` (`tugas_baru:1` dan `deadline:1`) menjadi format standar tanpa menghapus baris apa pun.
3. **Prisma Migrate (`0001_baseline`, `0002_better_auth_cutover`, `0003_drop_laravel_infra_tables`):**
   - Menambahkan kolom Better Auth (`name`, `email`, `email_verified`, `display_username`) pada `users` dan membuat `auth_sessions`, `auth_accounts`, `auth_verifications` (`InnoDB`, `utf8mb4_unicode_ci`).
   - Menghapus **7 tabel infrastruktur legacy Laravel** (`sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `migrations`) dan menghapus `externalTables` dari `prisma.config.ts`.
4. **Migrasi Kredensial Idempotent (`npm run cutover:migrate-auth`):**
   - Eksekusi ke-1: `3/3` user tersinkron ke `auth_accounts` (`provider_id = 'credential'`) dengan hash bcrypt `$2y$12$` legacy tetap utuh.
   - Eksekusi ke-2: `updatedUsers: 0, syncedAccounts: 3` (terbukti idempotent).
5. **Verifikasi Paritas (`npm run cutover:verify-parity` & `npm run db:verify-diff`):**
   - `12/12` tabel domain memiliki jumlah baris **100% identik** sebelum dan sesudah cutover (`users: 3`, `mahasiswa: 1`, `guru_dosen: 1`, `mata_kuliah: 1`, `mahasiswa_mata_kuliah: 1`, `prioritas: 3`, `status_tugas: 3`, `status_belajar: 3`, `tugas: 7`, `aktivitas_belajar: 1`, `tugas_akademik_progress: 2`, `notifikasi: 2`).
   - `usersWithoutCredentialAccount: 0`, `academicTaskAnomalies: 0`, `notificationAnomalies: 0`, `remainingLaravelTables: []`.
   - `prisma migrate diff`: **`No difference detected.`**.

---

## 4. Hasil Pengujian Terakhir (Pasca-Cutover)

| Jenis Uji | Perintah | Hasil Terverifikasi |
|---|---|---|
| **Lint & Typecheck** | `npm run lint && npm run typecheck` | Lulus (exit code `0`) |
| **Schema Validation & Diff** | `npm run db:validate && npm run db:verify-diff` | Schema valid; `No difference detected.` |
| **Unit Tests** | `npm run test:unit` | **10/10 file lulus** (Zod, Policy Matrix, JWT, Sistem Pakar `R1–R6`, UI & Theme Sync, A11y Focus) |
| **Integration Tests** | `npm run test:integration` | **10/10 file lulus** (MySQL 8.4 + Better Auth stateful + JWT + Redis 8 + BullMQ + Holiday API + cutover parity) |
| **Load / Performance Test** | `npm run test:load` (`scripts/load-test.mjs`) | Uji beban *concurrent* terotomasi terhadap budget `p95 <= 500 ms` (`SRS-NFR-PERF-002`) |
| **UAT & Bug Fix Report** | `docs/18_UAT_AND_QA_REPORT.md` | `17/17` skenario UAT 4 peran + `5/5` temuan bug teratasi + Berita Acara Sign-Off |
| **Production Build** | `npm run build` | Lulus (`next build` bersih seluruh route) |
| **E2E & WCAG 2.2 AA** | `npm run test:e2e` | **12/12 test lulus** (`chromium-desktop` 1280x720 & `chromium-mobile` 390x844), **0 violations** (`@axe-core/playwright`) |
| **BullMQ Worker & Scheduler** | `node scripts/worker.mjs --smoke && npm run scheduler:sync` | `workerReady: true`, scheduler `notifications-dispatch` & `notifications-cleanup` aktif |

---

## 5. Artefak Operasional & Catatan Keterbatasan

- **Artefak OCI VM & Cloudflare (`deploy/`):** Konfigurasi Nginx (`deploy/nginx/manajemen-tugas.conf`), unit `systemd` (`deploy/systemd/`), konfigurasi PM2 (`deploy/pm2/ecosystem.config.cjs`), konfigurasi Redis produksi (`deploy/redis/redis-production.conf`), cron (`deploy/cron/manajemen-tugas.cron`), skrip provisioning (`deploy/oci/provision-vm.sh`), serta manifest **Cloudflare Tunnel** (`deploy/cloudflare/cloudflared-config.yml` & `cloudflared.service`).
- **CI/CD & Observability:** Pipeline GitHub Actions modern (`.github/workflows/ci.yml` — Node.js 22 + MySQL 8.4 + Redis 8) dan metrik observability (`uptimeSeconds`, `dbLatencyMs`, `redisLatencyMs`, `memoryMb`) pada `GET /api/health`.
- **Catatan lingkungan lokal:** Provisioning ke VM OCI publik belum dieksekusi dari workstation lokal karena target server OCI berada di luar lingkungan lokal ini; seluruh konfigurasi, skrip, migrasi, paritas 12 tabel, worker BullMQ, dan verifikasi backup SHA-256 telah diuji secara lokal. Pada drill restore lintas-database (`--target-db db_rollback_drill_tmp`), akun DB aplikasi (`app`) tidak memiliki hak `CREATE DATABASE`, sehingga di produksi prosedur rollback menggunakan `--confirm-overwrite` terhadap DB target atau akun admin DB dengan hak `CREATE DATABASE`.
