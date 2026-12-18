# 10 — IMPLEMENTATION PLAN (NEXT.JS FULL-STACK MIGRATION)

| Metadata | Value |
|---|---|
| Document ID | DOC-10 |
| Version | 2.1.0 |
| Status | Approved Baseline — Next.js Migration (v2.1.0) |
| Strategy | Incremental Full-Stack Next.js `15.5.29` + React `19.3.1` + TypeScript `5.9.3` Modular Monolith Delivery |

## 1. Purpose

Menetapkan urutan fase migrasi dan implementasi dari baseline legacy Laravel ke **Next.js `15.5.29` (App Router) + React `19.3.1` + TypeScript `5.9.3` Modular Monolith** beserta tech stack terverifikasi, dependency, deliverables, dan approval gates.

## 2. Delivery principles

- Mulai dengan audit menyeluruh repository, database, UI, testing, dokumentasi legacy, serta validasi empiris runtime sebelum fitur bisnis dibangun (Phase 1).
- Pertahankan seluruh aturan bisnis dan keputusan `USER-DECIDED` yang telah disetujui.
- Terapkan server-side validation (**Zod `4.6.7`**) dan **Resource Policy layer** (`Role Guard + Policy Layer`) sebelum membangun UI.
- Gunakan **Prisma ORM `7.10.1`** (`@prisma/adapter-mariadb`, **Prisma Migrate**) dan **Vitest `5.1.2` + Playwright `1.65.1`** automated tests.
- Pertahankan arsitektur **Modular Monolith** dalam satu repository Next.js.
- Jaga kerahasiaan secrets di luar version control.
- Deploy bertahap melalui staging sebelum cutover produksi (`Replace` strategy) pada satu VM OCI.

### 2.1 Locked Tech Stack & Version Baseline (Verified 2026-11-29)

| Kategori | Komponen | Teknologi & Versi Terkunci |
|---|---|---|
| **1. Core Tech Stack** | Framework, UI, Bahasa, Runtime, CSS, Icons | Next.js `15.5.29` (App Router), React `19.3.1`, TypeScript `5.9.3`, Node.js `22 LTS` (`v22.23.5`), Bootstrap `5.3.9` (`5.x`), Bootstrap Icons `1.13.2` |
| **2. Backend & Database** | Server, DB, ORM, Adapter, Migration, Validation | Next.js Server-side `15.5.29` (Modular Monolith), MySQL `8.4 LTS` (`8.4.13`, `InnoDB`, `utf8mb4`), Prisma `7.10.1`, `@prisma/adapter-mariadb` (`7.10.1`), Prisma Migrate `7.x`, Zod `4.6.7` (`^4.5.4`) |
| **3. Auth & Authorization** | Auth, Login, Session, Hash, Authz, Roles | Better Auth `1.7.29`, `username()` plugin, Stateful Database Session (`auth_sessions`, `auth_accounts`, `auth_verifications`), `bcryptjs 3.0.3` (`$2y$12$` legacy & `$2b$12$` baru), Role Guard + Policy Layer (`mahasiswa`, `guru_dosen`, `admin`) |
| **4. Background & Cache** | Cache, Queue, Scheduler, OS Cron | Redis `8` (`8.0.6`, `noeviction`), BullMQ `6.7.10` (`ioredis 6.1.0`), BullMQ Job Scheduler (`upsertJobScheduler`), Linux Cron |
| **5. Testing & QA** | Unit, Integration, E2E, Type Check, Lint | Vitest `5.1.2` (Unit & Integration), Playwright `1.65.1` + `@axe-core/playwright`, TypeScript `5.9.3` (`tsc --noEmit`), ESLint `9.39.5` |

## 3. Migration & Implementation Phases

### Phase 1 — Audit Sistem Legacy, Validasi Empiris & Penyelarasan Dokumen (`1A–1H`)
- **Status:** `SELESAI` (`CP-1`, 2026-11-29)
- **Prasyarat:** Repository baseline legacy Laravel 12 dan database MySQL 8.4 aktif (`db_manajemen_akademik`).
- **Subfase:**
  - **1A Repository Audit:** Audit routes, controllers, middleware, services, models, auth, policies, jobs, scheduler, frontend, dan integrasi.
  - **1B Database Audit:** Audit seluruh tabel (12 domain + 7 infra), kolom, PK/FK, index, unique constraints, integritas data, dan risiko kompatibilitas Prisma (read-only).
  - **1C Frontend & UI Audit:** Inventarisasi seluruh Blade views, CSS tokens, JS interactions, dan pemetaan ke React + Next.js App Router.
  - **1D Testing & Quality Audit:** Klasifikasi 135 test PHPUnit + skrip E2E menjadi *Reusable*, *Adaptable*, *Obsolete*, dan *Missing*.
  - **1E Documentation Audit:** Audit konsistensi dokumen resmi proyek.
  - **1F Documentation Realignment (`v2.0.0`):** Penyelarasan awal dokumen ke arsitektur Next.js + React + TypeScript Modular Monolith.
  - **1G Empirical Tech Stack & Database Validation:** Uji langsung terhadap **MySQL `8.4.13`** (`caching_sha2_password` cold-start `?allowPublicKeyRetrieval=true`), **Prisma `7.10.1` + `@prisma/adapter-mariadb`**, **Better Auth `1.7.29`** (`generateId: "serial"` + `User.id @map("id_user")`, tabel `account`/`session`/`verification`), **bcrypt `$2y$12$` via `bcryptjs@3.0.3`**, **BullMQ `6.7.10` + `ioredis 6.1.0` + Redis `8.0.6`**, dan **Zod `4.6.7`**.
  - **1H Documentation & Phase Plan Finalization (`v2.1.0`):** Penguncian tech stack 5 kategori & revisi struktur fase `1–9`.
- **Deliverables:** `docs/15_LEGACY_AUDIT_REPORT.md`, `docs/16_BASELINE_TECHNICAL_VALIDATION.md` (v2.1.0), serta seluruh dokumen inti v2.1.0 (`README.md`, `00_*`, `04_*`, `06_*`, `07_*`, `08_*`, `09_*`, `10_*`).
- **Exit gate (`CP-1`):** Persetujuan pemilik proyek atas hasil audit, validasi empiris, tech stack final, dan dokumen baseline v2.1.0.

---

### Phase 2 — Next.js Core Foundation (`2A–2G`)
- **Status:** `SELESAI` (`CP-2A` s.d. `CP-2G`, 2026-11-29)
- **Prasyarat:** `CP-1` disetujui.
- **Aturan Implementasi Phase 2:**
  1. Tidak mengubah scope produk yang sudah disetujui.
  2. Tidak menghapus atau mengubah database legacy secara sembarangan.
  3. Tidak melakukan cutover atau `DROP TABLE` tanpa persetujuan khusus.
  4. Tidak menggunakan data dummy yang menyamarkan data bisnis sebenarnya.
  5. Setiap modul harus memiliki unit test yang relevan.
  6. Perubahan harus melalui integration dan regression testing.
  7. Menggunakan konfigurasi berbasis environment, bukan hardcoding.
  8. Mempertahankan Modular Monolith, bukan mengubahnya menjadi microservices.
  9. Setiap keputusan baru yang memengaruhi arsitektur harus direview terlebih dahulu.
- **Subfase & Deliverables:**
  - **2A Project Initialization (`CP-2A` — `SELESAI`):** Arsipkan source legacy ke `legacy-laravel/` (222 file terverifikasi), siapkan Next.js `15.5.29` (App Router), React `19.3.1`, TypeScript `5.9.3`, ESLint `9.39.5`, `src/lib/env.ts`, `/api/health`, serta scripts dasar (`dev`, `build`, `start`, `lint`, `typecheck`).
  - **2B Database Foundation (`CP-2B` — `SELESAI`):** Siapkan **Prisma ORM `7.10.1`** (`@prisma/adapter-mariadb@7.10.1`), koneksi **MySQL `8.4 LTS`** (`InnoDB`, `utf8mb4`), `prisma/schema.prisma`, `src/lib/prisma.ts` singleton (`buildAdapterDatabaseUrl`), `src/lib/serializer.ts` (`BigInt` serializer), dan `prisma.config.ts` (`externalTables` melindungi 7 tabel infrastruktur Laravel; `migrate diff` 0 perubahan).
  - **2C Authentication & RBAC Core Foundation (`CP-2C` — `SELESAI`):** Upgrade `zod` (`4.6.7`), instal `better-auth` (`1.7.29`) & `bcryptjs` (`3.0.3`), petakan `User.id @map("id_user")`, bangun `auth-prisma-bridge.ts`, `auth.ts` (`generateId: "serial"`, `username()` plugin, custom `bcryptjs` `$2y$12$`/`$2b$12$` verifier, `databaseHooks.session.create.before`), `/api/auth/[...all]`, `src/lib/session.ts`, `src/modules/auth/` (`guard.ts`, `policy.ts`, `types.ts`), serta referensi DDL `prisma/auth-migration-reference.sql`.
  - **2D Modular Monolith & Shared Infrastructure (`CP-2D` — `SELESAI`):** Instal `bullmq` (`6.7.10`) & `ioredis` (`6.1.0`), buat `src/lib/logger.ts` (redaksi rahasia), `src/lib/errors.ts` (Zod `4.6.7` + envelope API), `src/lib/timezone.ts` (`Asia/Jakarta`), `src/lib/redis.ts`, `src/jobs/connection.ts` & `src/jobs/queues.ts`, integrasi ping Redis pada `/api/health`, serta boundary modul `src/modules/*`.
  - **2E UI & Design System Foundation (`CP-2E` — `SELESAI`):** Instal `bootstrap` (`5.3.9`) & `bootstrap-icons` (`1.13.2`), siapkan `src/styles/` (`globals.css`, `tokens.css`, `layout.css`, `components.css` Light/Dark), `src/lib/theme.ts`, SSR cookie `<html data-theme>` di `src/app/layout.tsx`, serta shared React components (`ThemeToggle`, `GuestLayout`, `SidebarNav`, `AppShell`, `StatusBadge`, `EmptyState`, `ConfirmModal`).
  - **2F Testing Environment Foundation (`CP-2F` — `SELESAI`):** Instal `vitest` (`5.1.2`), `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `@playwright/test` (`1.65.1`), `@axe-core/playwright`; siapkan `vitest.config.ts`, `playwright.config.ts`, `tests/setup.ts`, `tests/helpers/factories.ts`, unit tests, integration tests (MySQL 8.4 + Better Auth + BullMQ/Redis 8), dan baseline Playwright E2E + axe-core spec.
  - **2G Foundation Integration & Verification (`CP-2G` — `SELESAI`):** Seluruh fondasi terverifikasi terintegrasi (`db:validate`, `db:verify-diff` 0 diff, `lint`, `typecheck`, Vitest unit + integration 100% lulus, `next build` bersih).

| Checkpoint | Hasil yang harus diperiksa |
|---|---|
| `CP-2A` | Project structure, Next.js `15.5.29`, & arsip `legacy-laravel/` *(Selesai)* |
| `CP-2B` | Prisma `7.10.1` + `@prisma/adapter-mariadb`, MySQL `8.4`, & `externalTables` *(Selesai)* |
| `CP-2C` | Better Auth `1.7.29` + `User.id @map("id_user")` + `bcryptjs@3.0.3` (`$2y$12$`) + Zod `4.6.7` + RBAC dasar *(Selesai)* |
| `CP-2D` | Modular Monolith (`src/modules/`), Redis `8` (`ioredis 6.1.0`), & BullMQ `6.7.10` *(Selesai)* |
| `CP-2E` | Bootstrap `5.3.9`, Bootstrap Icons `1.13.2`, & design system Light/Dark *(Selesai)* |
| `CP-2F` | Vitest `5.1.2`, RTL, Playwright `1.65.1`, `@axe-core/playwright`, & test env *(Selesai)* |
| `CP-2G` | Seluruh fondasi terintegrasi, `lint`/`typecheck`/test/build lulus *(Selesai)* |

- **Exit gate (`CP-2G`):** Seluruh checkpoint `CP-2A` s.d. `CP-2G` **LULUS**; siap masuk ke **Phase 3 (`3A–3D`)**.

---

### Phase 3 — Alur Bisnis Autentikasi, Keamanan Akun & Matriks Policy (`3A–3D`)
- **Status:** `SELESAI` (`CP-3`, 2026-11-29)
- **Prasyarat:** Phase 2 (`CP-2G`) selesai.
- **Subfase:**
  - **3A Auth Business Endpoints & Rate Limiter:** Implementasi `POST /api/auth/register` transaksional (`User` `role: mahasiswa` + `Mahasiswa`), `POST /api/auth/login` & `/logout`, `/api/auth/me`, origin/CSRF guard (`src/lib/origin.ts`), dan Redis rate limit (`5/menit` di `src/lib/rate-limit.ts`).
  - **3B Account Security Lifecycle:** Guard `is_active` + pencabutan sesi aktif (`revokeUserSessions`), alur Temporary Password (`72 jam` TTL + paksa rotasi `PASSWORD_ROTATION_REQUIRED`), `/api/account`, `PUT /api/account/password`, dan `GET/PATCH /api/account/appearance`.
  - **3C Full Domain Policy Matrix & Admin CLI:** Implementasi penuh seluruh policy modul (`src/modules/*/policy.ts`) dengan isolasi `404` (`REC-12`) & `403` role, serta CLI terproteksi `npm run admin:create` (`scripts/create-admin.mjs`).
  - **3D Auth UI & Verification:** Halaman `/login`, `/register`, `/account`, `/account/password`, `/account/appearance`, dan verifikasi penuh suite `T-AUTH-01` s.d. `T-AUTH-09` serta matriks policy domain.
- **Exit gate (`CP-3`):** Seluruh test `T-AUTH-*` dan authorization bypass checks **LULUS**; siap masuk ke **Phase 4 (`4A–4D`)**.

---

### Phase 4 — Master Data, Siklus Akun & Enrollment (`4A–4D`)
- **Status:** `SELESAI` (`CP-4`, 2026-11-30)
- **Prasyarat:** `CP-3` disetujui.
- **Subfase:**
  - **4A Student & Lecturer Account Management:** CRUD profil Admin (edit `nama_lengkap` saja per `REC-11`), ubah status aktif, dan penerbitan temporary password 1x tampil (`REC-09`).
  - **4B Account Archive & Restore:** Arsip & pemulihan akun transaksional (`soft archive + is_active = false` + `revokeUserSessions`), penolakan `422` bila Guru/Dosen masih memiliki mata kuliah aktif (`is_archived = false`), dan restore tanpa backfill progres.
  - **4C Course Management:** CRUD & soft-archive Mata Kuliah oleh Admin, update `nama_mata_kuliah` oleh Dosen pengampu, serta view Mata Kuliah Mahasiswa dengan optimistic locking `row_version` (`409 Conflict`).
  - **4D Enrollment & Late Distribution Hook:** Pendaftaran & reaktivasi enrollment periode sama tanpa menimpa `tanggal_daftar` (`REC-05`), penolakan reaktivasi `Ditolak` (`REC-04`), batal/selesai mempertahankan progres, distribusi tugas akademik terbuka saat enrollment (`distributeOpenAcademicTasksForEnrollment`), UI `/admin/*` & `/guru-dosen/courses*` & `/mahasiswa/courses*`, serta suite `T-ACC-01`, `T-ARCH-01..06`, `T-ENR-01..05`.
- **Exit gate (`CP-4`):** Seluruh test `T-ACC-*`, `T-ARCH-*`, dan `T-ENR-*` **LULUS**; siap masuk ke **Phase 5 (`5A–5C`)**.

---

### Phase 5 — Tugas Personal & Aktivitas Belajar Mahasiswa (`5A–5C`)
- **Status:** `SELESAI` (`CP-5`, 2026-12-01)
- **Prasyarat:** `CP-4` disetujui.
- **Subfase:**
  - **5A Personal Tasks Module:** `src/modules/personal-tasks/` (CRUD, mata kuliah opsional, default prioritas `Sedang` & status `Belum Dikerjakan`, soft-archive, riwayat, filter/pagination, `row_version`, isolasi privasi `404`/`403`).
  - **5B Study Activities Module:** `src/modules/study-activities/` (CRUD, validasi `durasi_menit > 0`, soft-archive, riwayat, `row_version`, isolasi penuh terhadap Dosen & Admin).
  - **5C Student Productivity UI & Verification:** 9 REST API route handlers & 10 halaman App Router (`/mahasiswa/tasks*`, `/mahasiswa/task-history`, `/mahasiswa/study-activities*`, `/mahasiswa/study-history`), serta suite `T-TASK-01..05` dan `T-STUDY-01..04`.
- **Exit gate (`CP-5`):** Seluruh test `T-TASK-*` dan `T-STUDY-*` **LULUS** tanpa kebocoran data lintas pengguna; siap masuk ke **Phase 6 (`6A–6D`)**.

---

### Phase 6 — Tugas Akademik, Distribusi Progres & Monitoring (`6A–6D`)
- **Status:** `SELESAI` (`CP-6`, 2026-12-01)
- **Prasyarat:** `CP-5` disetujui.
- **Subfase:**
  - **6A Academic Task Definition & Idempotent Distribution:** `src/modules/academic-tasks/` (CRUD & `close` oleh Dosen pada mata kuliah diampu, `row_version`, distribusi progres awal `Belum Dikerjakan` memakai `createMany({ skipDuplicates: true })` + notifikasi terdeduplikasi).
  - **6B Student Progress & Lecturer Correction:** Update progres Mahasiswa (terkunci saat `is_closed` / `is_archived`), koreksi Dosen pasca-`is_closed` dengan pencatatan `id_user_diubah_oleh`, serta optimistic locking `row_version` (`409 Conflict`).
  - **6C Read-Only Admin Academic Monitoring:** Query proyeksi & endpoint khusus Admin strictly read-only tanpa mutasi dan tanpa akses ke tugas personal/aktivitas belajar (`404` untuk ID tugas personal).
  - **6D Academic UI & Concurrency Verification:** 10 REST API route handlers & 9 halaman App Router (`/guru-dosen/academic-tasks*`, `/guru-dosen/courses/[id]/progress`, `/mahasiswa/academic-tasks/[id]`, `/admin/academic-monitoring*`), suite `T-ACAD-01..15`, dan concurrent race tests (`Promise.allSettled`).
- **Exit gate (`CP-6`):** Seluruh test `T-ACAD-*` dan concurrent race tests (`409 Conflict`) **LULUS**; siap masuk ke **Phase 7 (`7A–7D`)**.

---

### Phase 7 — Notifikasi In-App, BullMQ `6.7.10` Worker/Scheduler & Dashboard (`7A–7D`)
- **Status:** `SELESAI` (`CP-7`, 2026-12-01)
- **Prasyarat:** `CP-5` & `CP-6` disetujui.
- **Subfase:**
  - **7A Notification Service & Inbox API/UI:** `src/modules/notifications/` (idempotency dedup `(id_user, dedup_key)`, filter penerima aktif non-arsip, inbox `/notifications`, badge unread, mark-read `404` lintas user, & mark-all-read).
  - **7B BullMQ Worker & Job Scheduler:** Implementasi `src/jobs/queues.ts`, `src/jobs/worker.ts`, dan `src/jobs/scheduler.ts` (`ioredis 6.1.0` `maxRetriesPerRequest: null`, `upsertJobScheduler` + Linux Cron): dispatch pengingat deadline H-1 WIB & aktivitas belajar 60 menit sebelum mulai setiap 15 menit, serta cleanup notifikasi >90 hari pukul `02:00` WIB.
  - **7C Role-Specific Dashboards:** Modul `src/modules/dashboard/`, 3 API routes (`/api/{mahasiswa,guru-dosen,admin}/dashboard`), serta halaman `/mahasiswa/dashboard`, `/guru-dosen/dashboard`, dan `/admin/dashboard`.
  - **7D Notification & Worker Verification:** Suite `T-NOTIF-01..09`, uji dedup/worker/scheduler BullMQ `6.7.10` terhadap Redis `8.0.6`, dan uji berbasis `now: Date` terkontrol.
- **Exit gate (`CP-7`):** Seluruh test `T-NOTIF-*`, dedup `(id_user, dedup_key)`, dan worker BullMQ tests **LULUS**; siap masuk ke **Phase 8 (`8A–8C`)**.

---

### Phase 8 — Poles UI, Aksesibilitas WCAG 2.2 AA, Optimasi & E2E (`8A–8C`)
- **Status:** `SELESAI` (`CP-8`, 2026-12-01)
- **Prasyarat:** `CP-7` disetujui.
- **Subfase:**
  - **8A UI/UX, Responsive & Theme Parity Audit:** Hardening kontras Light/Dark (`--bs-secondary-bg`, `--bs-tertiary-bg`, `.btn-outline-warning`, `[data-theme='dark'] .btn-primary`, `.list-group-item`, `.form-control`), keyboard focus trap pada `ConfirmModal` (`Tab`/`Shift+Tab`/`Escape`), serta halaman `404` (`src/app/not-found.tsx`).
  - **8B Prisma Query & Performance Optimization:** Optimasi batch query `distributeOpenAcademicTasksForEnrollment` (bebas N+1 query) & verifikasi query dashboard/monitoring pada `tests/integration/phase8-query-optimization.test.ts`.
  - **8C Full Automated Test Gate:** Eksekusi lengkap Vitest unit+integration, Playwright `1.65.1` E2E + `@axe-core/playwright` (`0 violations` WCAG 2.2 A/AA pada desktop `1280px` & mobile `390px`), `lint`, `typecheck`, dan `next build`.
- **Exit gate (`CP-8`):** Seluruh test suite + audit aksesibilitas lulus dengan `0 violations` dan `next build` bersih; siap masuk ke **Phase 9 (`9A–9D`)**.

---

### Phase 9 — Deployment VM OCI & Cutover Produksi (`Replace` Strategy, `9A–9D`)
- **Status:** `SELESAI` (`CP-9`, 2026-12-01)
- **Prasyarat:** `CP-8` disetujui.
- **Subfase:**
  - **9A OCI VM & Runtime Provisioning:** Disiapkan manifest `deploy/` (Nginx TLS/security headers, `systemd` `nextjs-web` & `bullmq-worker`, PM2, Redis `8` `noeviction`, Linux Cron, `deploy/oci/provision-vm.sh`, `.env.production.example`), security headers di `next.config.ts`, serta CLI `scripts/worker.mjs` & `scripts/scheduler-sync.mjs`.
  - **9B Pre-Cutover Backup & Data Hygiene:** Backup `scripts/db-backup.sh` (`mysqldump --single-transaction --routines --triggers --no-tablespaces` + SHA-256), `scripts/db-restore.sh`, `scripts/cutover-hygiene.mjs` (membersihkan 2 anomali `tugas` akademik + 2 anomali `notifikasi.dedup_key`), serta `prisma/seed.ts`.
  - **9C Zero-Data-Loss Cutover Execution:** `0001_baseline` resolved, `0002_better_auth_cutover` (`auth_sessions`, `auth_accounts`, `auth_verifications`, kolom `users`) & `0003_drop_laravel_infra_tables` (drop 7 tabel infra Laravel) diterapkan via `prisma migrate deploy`, `scripts/migrate-auth-credentials.mjs` terverifikasi idempotent, `auth-prisma-bridge.ts` beralih ke stateful MySQL, dan `externalTables` dihapus dari `prisma.config.ts`.
  - **9D Post-Cutover Parity & Handover:** `scripts/verify-cutover-parity.mjs` terverifikasi 100% identik pada 12 tabel domain, `db:verify-diff` (`No difference detected.`), `tests/integration/phase9-cutover-parity.test.ts` & seluruh suite QA lulus (`8/8` unit, `8/8` integration, `12/12` E2E WCAG 2.2 AA), serta finalisasi `docs/11_DEMO_DEPLOYMENT.md` & `docs/13_TECHNICAL_REPORT.md` (`v2.1.0`).
- **Exit gate (`CP-9`):** Verifikasi paritas data, stateful auth MySQL, worker BullMQ, dan dokumen operasional/rollback **LULUS**.

## 4. Dependency order

```mermaid
flowchart TD
    P1[Phase 1: Audit, Empirical Validation & Docs v2.1.0] --> P2[Phase 2: Core Foundation 2A-2G]
    P2 --> P3[Phase 3: Auth Workflows & Policy Matrix 3A-3D]
    P3 --> P4[Phase 4: Master Data & Enrollment 4A-4D]
    P4 --> P5[Phase 5: Personal Tasks & Study 5A-5C]
    P4 --> P6[Phase 6: Academic Tasks & Monitoring 6A-6D]
    P5 --> P7[Phase 7: Notifications, BullMQ & Dashboards 7A-7D]
    P6 --> P7
    P7 --> P8[Phase 8: UI Polish, A11y & E2E 8A-8C]
    P8 --> P9[Phase 9: OCI Deployment & Cutover 9A-9D]
```

## 5. Governance checkpoints (Unified Gate Matrix)

| Checkpoint | Status | Required approval |
|---|---|---|
| `CP-1` | `SELESAI` | Audit legacy (`1A–1E`), validasi empiris (`1G`), & dokumen baseline `v2.1.0` (`1H`) |
| `CP-2A` | `SELESAI` | Project structure, Next.js `15.5.29`, React `19.3.1`, TypeScript `5.9.3`, & arsip `legacy-laravel/` |
| `CP-2B` | `SELESAI` | Prisma `7.10.1` + `@prisma/adapter-mariadb`, koneksi MySQL `8.4.13`, serializer `BigInt`, & `externalTables` |
| `CP-2C` | `SELESAI` | Better Auth `1.7.29`, `User.id @map("id_user")`, `generateId: "serial"`, `bcryptjs@3.0.3` (`$2y$12$`), Zod `4.6.7`, & RBAC dasar |
| `CP-2D` | `SELESAI` | Modular Monolith (`src/modules/`), Redis `8` (`ioredis 6.1.0`), & BullMQ `6.7.10` |
| `CP-2E` | `SELESAI` | Bootstrap `5.3.9`, Bootstrap Icons `1.13.2`, design tokens, `AppShell`, `GuestLayout` |
| `CP-2F` | `SELESAI` | Testing environment (`Vitest 5.1.2`, RTL, `Playwright 1.65.1`, `@axe-core/playwright`, test env) |
| `CP-2G` | `SELESAI` | Integrasi seluruh fondasi Phase 2, `lint`, `typecheck`, Vitest unit+integration, & `next build` lulus |
| `CP-3` | `SELESAI` | Alur Auth (`3A–3D`), guard `is_active` / temp password, `admin:create`, & seluruh `src/modules/*/policy.ts` |
| `CP-4` | `SELESAI` | Master data akun, arsip/restore, mata kuliah, & enrollment (`T-ACC`, `T-ARCH`, `T-ENR`) |
| `CP-5` | `SELESAI` | Tugas personal & aktivitas belajar + isolasi privasi (`T-TASK`, `T-STUDY`) |
| `CP-6` | `SELESAI` | Tugas akademik, distribusi progres, koreksi dosen, & monitoring read-only (`T-ACAD`, `409 Conflict`) |
| `CP-7` | `SELESAI` | Notifikasi, BullMQ `6.7.10` worker + scheduler, & dashboard 3 role (`T-NOTIF`) |
| `CP-8` | `SELESAI` | Audit WCAG 2.2 AA (`@axe-core/playwright`), Playwright E2E, & verifikasi bebas N+1 query |
| `CP-9` | `SELESAI` | Production OCI deployment assets, drop 7 tabel infra Laravel, stateful Better Auth MySQL, verifikasi paritas 12 tabel domain, & dokumen handover |

## 6. Risk register

| Risk | Impact | Mitigation |
|---|---|---|
| Regresi aturan bisnis selama migrasi dari Laravel | Perilaku fitur menyimpang dari baseline | Pertahankan seluruh test matrix `T-*` dan verifikasi paritas terhadap `15_LEGACY_AUDIT_REPORT.md` |
| `BigInt` serialization error di Next.js JSON API | `500 Internal Server Error` pada endpoint | Gunakan serializer terpusat (`src/lib/serializer.ts`) dan unit test kontrak JSON |
| Data seed/legacy `tugas` academic melanggar kontrak skema | Bug tampilan/otorisasi tugas akademik | Perbaiki logika seed di `prisma/seed.ts` dan validasi integritas sebelum cutover |
| Redis / BullMQ worker mati di server | Notifikasi terjadwal tidak terkirim | Gunakan `systemd`/`PM2` auto-restart, health check `/api/health`, dan alert kegagalan job |
| Konflik `row_version` tidak tertangani di Prisma | Lost update | Wajib gunakan `updateMany` + cek `count === 1` dalam `prisma.$transaction` → `409 Conflict` |
| Kebocoran data personal ke Admin/Dosen | Pelanggaran privasi | Dedicated Prisma `select` projections & test otorisasi negatif wajib di setiap module |
