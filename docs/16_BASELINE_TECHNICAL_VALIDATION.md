# 16 — FINAL DATABASE & BASELINE TECHNICAL VALIDATION (PHASE 1G)

| Metadata | Nilai |
|---|---|
| Document ID | DOC-16 |
| Version | 2.1.0 |
| Validation Date | 2026-11-29 |
| Target Baseline | Next.js `15.5.29` (App Router) + React `19.3.1` + TypeScript `5.9.3` Modular Monolith, MySQL `8.4 LTS` (`8.4.13`, `InnoDB`, `utf8mb4`), Prisma `7.10.1` (`@prisma/adapter-mariadb`, `Prisma Migrate`), Better Auth `1.7.29`, bcryptjs `3.0.3`, Zod `4.6.7`, BullMQ `6.7.10` + ioredis `6.1.0` + Redis `8.0.6`, Node.js `22 LTS` (`v22.23.5`), Server-side only |
| Migration Strategy | **Replace** (Laravel → Next.js; data & skema bisnis lama dipertahankan sejauh kompatibel) |
| Parent Docs | `00_PROJECT_OVERVIEW.md` s.d. `10_IMPLEMENTATION_PLAN.md`, `15_LEGACY_AUDIT_REPORT.md` |

---

## Ringkasan Eksekutif & Baseline Tech Stack Terverifikasi (2026-11-29)

Dokumen ini mendokumentasikan hasil validasi teknis langsung dan uji empiris terisolasi terhadap seluruh komponen tech stack baseline yang disetujui:

### 1. Core Technology Stack
| Komponen | Teknologi | Versi Final | Status |
|---|---|---|---|
| **Framework utama** | Next.js (App Router) | `15.5.29` | **Terpasang & Terverifikasi** |
| **UI Library** | React (`react`, `react-dom`) | `19.3.1` | **Terpasang & Terverifikasi** |
| **Bahasa pemrograman** | TypeScript | `5.9.3` | **Terpasang & Terverifikasi** |
| **Runtime** | Node.js | `22 LTS` (`v22.23.5` aktif; syarat `>=22.0.0`) | **Terverifikasi di Host** |
| **CSS Framework** | Bootstrap | `5.3.9` (`5.x`, `^5.3.9`) | **Siap Integrasi (Phase 2E)** |
| **Icon Library** | Bootstrap Icons | `1.13.2` (`^1.13.2`) | **Terverifikasi Versi** |

### 2. Backend & Database (`Modular Monolith` — `Server-side only`)
| Komponen | Teknologi | Versi Final | Status |
|---|---|---|---|
| **Backend Framework** | Next.js Server-side | `15.5.29` | **Terpasang & Terverifikasi** |
| **Database** | MySQL | `8.4 LTS` (`8.4.13`, `InnoDB`, `utf8mb4`) | **Terverifikasi Langsung (`127.0.0.1:3308`)** |
| **ORM** | Prisma (`prisma`, `@prisma/client`) | `7.10.1` | **Terpasang & Terverifikasi** |
| **Database Adapter** | `@prisma/adapter-mariadb` | `7.10.1` | **Terpasang & Terverifikasi** *(butuh `?allowPublicKeyRetrieval=true` untuk dev lokal non-TLS; TLS di produksi)* |
| **Database Migration** | Prisma Migrate | `7.x` (`7.10.1`) | **Tervalidasi (`migrate diff` 0 perubahan)** |
| **Validation** | Zod | `4.6.7` (`^4.5.4`) | **Tervalidasi Selaras Better Auth** *(upgrade dari `3.25.76` sebelum modul fitur)* |

### 3. Authentication & Authorization
| Komponen | Teknologi / Pendekatan | Versi / Spesifikasi Final | Status Validasi Empiris |
|---|---|---|---|
| **Authentication** | Better Auth | `1.7.29` (`^1.7.29` + `@better-auth/prisma-adapter@1.7.29`) | **Tervalidasi Empiris** |
| **Login** | Username + Password | Plugin `username()` (`better-auth/plugins/username`) | **Ditetapkan & Tervalidasi** |
| **Session** | Stateful Database Session | `auth_sessions`, `auth_accounts`, `auth_verifications` + `HttpOnly` cookie; `generateId: "serial"` + `User.id @map("id_user")` | **Tervalidasi Empiris** |
| **Password Hash** | `bcrypt` legacy `$2y$12$` | `bcryptjs` `3.0.3` (`^3.0.3`) via `emailAndPassword.password: { hash, verify }` | **Tervalidasi Langsung (`compare` `$2y$12$` = `true`; hash baru `$2b$12$`)** |
| **Authorization** | Role Guard + Policy Layer | `src/modules/*/policy.ts` + Prisma query scoping | **Pendekatan Ditetapkan** |
| **User Roles** | Mahasiswa, Guru/Dosen, Admin | `mahasiswa`, `guru_dosen`, `admin` | **Ditetapkan** |

### 4. Background Processing & Cache
| Komponen | Teknologi | Versi Final | Status Validasi Empiris |
|---|---|---|---|
| **Cache** | Redis | `8` (`8.0.6` aktif di `127.0.0.1:6379`, `maxmemory-policy: noeviction`, client `ioredis@^6.1.0`) | **Terverifikasi Langsung** |
| **Queue** | BullMQ | `6.7.10` (`^6.7.10`, `maxRetriesPerRequest: null`) | **Tervalidasi Empiris (`Queue` + `Worker` + `QueueEvents`)** |
| **Job Scheduler** | BullMQ Job Scheduler | `6.7.10` (`upsertJobScheduler`) | **Tervalidasi Empiris** |
| **System Scheduler** | Linux Cron | Mengikuti OS (Ubuntu Server / Linux) | **Ditetapkan** |

### 5. Testing & Quality Assurance
| Komponen | Teknologi | Versi Final | Fungsi |
|---|---|---|---|
| **Unit Testing** | Vitest | `5.1.2` (`^5.1.2`) | Pengujian unit (Zod schema, Policy, serializer, domain helper) |
| **Integration Testing** | Vitest | `5.1.2` | Pengujian integrasi API, Prisma + MySQL 8.4, & BullMQ + Redis 8 |
| **E2E Testing** | Playwright | `1.65.1` (`@playwright/test@^1.65.1` + `@axe-core/playwright`) | Pengujian alur aplikasi & aksesibilitas WCAG 2.2 AA |
| **Type Checking** | TypeScript | `5.9.3` (`tsc --noEmit`) | Pemeriksaan tipe statis |
| **Linting** | ESLint | `9.39.5` (`eslint-config-next@15.5.29`) | Pemeriksaan kualitas kode |

---

## 1. Validasi Langsung MySQL 8.4 LTS (`8.4.13` Live Verification)

### 1.1 Status Host & Koneksi Live MySQL 8.4 (2026-11-27)
- **MySQL `8.4.13`** (container Docker `db-akademik-mysql`, `127.0.0.1:3308`, database `db_manajemen_akademik`): **Active & Terverifikasi Langsung** (read-only).
- **Node.js `v22.23.5`** dan **Redis Server `v8.0.6`** (`127.0.0.1:6379`): **Active**.
- Hasil parameter server aktual MySQL `8.4.13`:
  - `VERSION()`: `8.4.13`
  - `@@default_storage_engine`: `InnoDB`
  - `@@character_set_server`: `utf8mb4`
  - `@@collation_server`: `utf8mb4_0900_ai_ci`
  - `@@authentication_policy`: `*,,` (default `caching_sha2_password`; `default_authentication_plugin` sudah dihapus di MySQL 8.4)
  - `@@sql_mode`: `ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION`

### 1.2 Hasil Query Verifikasi Langsung pada `db_manajemen_akademik` (MySQL 8.4.13)
1. **Tabel, Engine, Collation, & Riwayat Migrasi:**
   - Seluruh **19 tabel** terverifikasi memakai engine `InnoDB` dan `TABLE_COLLATION = utf8mb4_unicode_ci`:
     - **12 tabel domain:** `users` (3 baris), `mahasiswa` (1), `guru_dosen` (1), `mata_kuliah` (1), `mahasiswa_mata_kuliah` (1), `prioritas` (3), `status_tugas` (3), `status_belajar` (3), `tugas` (7), `tugas_akademik_progress` (2), `aktivitas_belajar` (1), `notifikasi` (2).
     - **6 tabel infrastruktur Laravel:** `sessions` (46 baris), `cache` (0), `cache_locks` (0), `jobs` (0), `job_batches` (0), `failed_jobs` (0).
     - **1 tabel migrasi Laravel:** `migrations` (14 baris, seluruhnya `batch = 1`).
2. **Foreign Keys (`information_schema.referential_constraints`):**
   - Terverifikasi **19 constraint FK** pada tabel domain dengan **`DELETE_RULE = RESTRICT`** dan **`UPDATE_RULE = NO ACTION`**.
3. **Unique Constraints & Indexes (`information_schema.statistics`):**
   - Seluruh unique constraint (`users_username_unique`, `mahasiswa_npm_unique`, `guru_dosen_nip_guru_unique`, `mata_kuliah_kode_mata_kuliah_unique`, `mahasiswa_mata_kuliah_periode_unique`, `tugas_akademik_progress_unique`, `notifikasi_dedup_unique`) serta indeks performa terverifikasi aktif.
4. **Tipe Kolom Aktual MySQL 8.4 (`information_schema.columns`):**
   - Terkonfirmasi MySQL 8.4 tidak memakai display width integer: `bigint unsigned` (semua PK/FK & `resource_id`), `int unsigned` (`row_version DEFAULT 1`), `smallint unsigned` (`durasi_menit`), `tinyint(1)` (boolean), dan `enum(...)` (`role`, `semester`, `status`, `task_type`).
5. **Temuan Data Aktual yang Wajib Diperhatikan Saat Migrasi Phase 2:**
   - **Perbedaan Collation Server vs Tabel Eksisting:** `@@collation_server` adalah `utf8mb4_0900_ai_ci`, sedangkan seluruh tabel eksisting memakai `utf8mb4_unicode_ci`. Tabel baru **Better Auth** (`auth_sessions`, `auth_accounts`) **wajib** memakai `COLLATE utf8mb4_unicode_ci` agar FK `user_id` ke `users.id_user` dan komparasi string konsisten.
   - **Prefix Hash Bcrypt Live:** Ketiga akun (`dosen1`, `mhs1`, `admin`) terverifikasi memakai prefix hash **`$2y$12$`** sepanjang 60 karakter dari PHP/Laravel.
   - **Anomali Data Live `tugas` & `notifikasi`:** Pada tabel `tugas` (7 baris), baris `id_tugas = 1` & `2` (`task_type = 'academic'`) tercatat memiliki `id_user = 2`, `id_mahasiswa_pemilik = 1`, dan `id_status = 2 / 3`; serta pada `notifikasi` (2 baris), `dedup_key` tercatat `'tugas_baru:1'` dan `'deadline:1'`. Keduanya wajib dibersihkan sebelum/saat cutover.
   - **Verifikasi Skema Prisma (`migrate diff`):** Pada Phase 2B telah diverifikasi `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` menghasilkan `No difference detected.` dengan `0 DROP TABLE` dan perlindungan 7 tabel infrastruktur Laravel via `externalTables` di `prisma.config.ts`.

### 1.3 Temuan Cold-Start `caching_sha2_password` (`ER_CANNOT_RETRIEVE_RSA_KEY`)
- Pada uji koneksi ulang setelah container `db-akademik-mysql` (`MySQL 8.4.13`, `@@authentication_policy = *,,`) baru restart dengan cache `caching_sha2_password` kosong, `@prisma/adapter-mariadb` (`7.10.1`) yang terhubung via TCP non-TLS (`127.0.0.1:3308`) tanpa parameter `?allowPublicKeyRetrieval=true` gagal dengan error `ER_CANNOT_RETRIEVE_RSA_KEY` (*RSA public key is not available client side*).
- **Solusi Tervalidasi:**
  - **Development lokal non-TLS:** tambahkan `?allowPublicKeyRetrieval=true` pada `DATABASE_URL` atau konfigurasi `PrismaMariaDb` (terbukti langsung memulihkan koneksi ke `MySQL 8.4.13`).
  - **Staging / Produksi:** wajib gunakan koneksi **TLS/SSL** (bukan `allowPublicKeyRetrieval=true`).

---

## 2. Validasi Skema Prisma ORM `7.10.1` & Pemetaan `BIGINT UNSIGNED`

### 2.1 Arsitektur Prisma ORM `7.10.1`
- **Konfigurasi:** Prisma ORM `7.10.1` (`@prisma/adapter-mariadb@7.10.1`) menggunakan file `prisma.config.ts` di root project untuk konfigurasi datasource (`DATABASE_URL` MySQL 8.4), path schema (`prisma/schema.prisma`), `experimental.externalTables`, serta seed command (`prisma/seed.ts`).
- **Generator:** Menggunakan `provider = "prisma-client"` (ESM-first, generated output di `src/generated/prisma`) yang kompatibel penuh dengan Node.js `v22.23.5` dan TypeScript `5.9.3` strict mode.
- **PrismaClient Runtime & Lazy Proxy:** Teruji empiris bahwa baik objek `prisma` (lazy `Proxy` di `src/lib/prisma.ts`) maupun `getPrisma()` mengekspos `_runtimeDataModel` dengan seluruh 12 model domain saat ini dan dapat dipakai langsung oleh `prismaAdapter`.
- **Prisma Migrate:** Seluruh perubahan skema dikelola secara eksklusif oleh `prisma migrate dev` (pengembangan) dan `prisma migrate deploy` (staging/produksi) dengan tabel riwayat `_prisma_migrations`.
- **Server-Side Only:** `PrismaClient` singleton (`src/lib/prisma.ts`) hanya boleh diimpor di Server Components, API Route Handlers (`export const runtime = 'nodejs'`), Domain Services, dan BullMQ Workers.

### 2.2 Pemetaan Lengkap 12 Tabel Domain & `BIGINT UNSIGNED`
| Tabel MySQL | Model Prisma | Primary Key (`@id @default(autoincrement()) @db.UnsignedBigInt`) | Foreign Keys (`@db.UnsignedBigInt`, `onDelete: Restrict`) |
|---|---|---|---|
| `users` | `User` | `id @map("id_user")` *(kolom SQL tetap `id_user`)* | — |
| `mahasiswa` | `Mahasiswa` | `id_mahasiswa` | `id_user` (`@unique`) → `User` |
| `guru_dosen` | `GuruDosen` | `id_guru_dosen` | `id_user` (`@unique`) → `User` |
| `mata_kuliah` | `MataKuliah` | `id_mata_kuliah` | `guru_dosen_id` → `GuruDosen` |
| `mahasiswa_mata_kuliah` | `Enrollment` | `id_mahasiswa_mata_kuliah` | `id_mahasiswa` → `Mahasiswa`, `id_mata_kuliah` → `MataKuliah` |
| `prioritas` | `Prioritas` | `id_prioritas` | — |
| `status_tugas` | `StatusTugas` | `id_status` | — |
| `status_belajar` | `StatusBelajar` | `id_status_belajar` | — |
| `tugas` | `Tugas` | `id_tugas` | `id_mata_kuliah?`, `id_prioritas`, `id_status?`, `id_user`, `id_pembuat_guru_dosen?`, `id_mahasiswa_pemilik?` |
| `aktivitas_belajar` | `AktivitasBelajar` | `id_aktivitas` | `id_mata_kuliah?`, `id_status_belajar`, `id_mahasiswa` |
| `tugas_akademik_progress` | `ProgresTugasAkademik` | `id_progress` | `id_tugas`, `id_mahasiswa`, `id_status`, `id_user_diubah_oleh` |
| `notifikasi` | `Notifikasi` | `id_notifikasi` | `id_user` → `User` |

### 2.3 Pipeline End-to-End `BigInt` di TypeScript & Next.js
Karena Prisma memetakan `BIGINT UNSIGNED` ke tipe `bigint` JavaScript yang tidak dapat diserialisasi langsung oleh `JSON.stringify()`:
1. **Input API / Route Params (Zod `4.6.7`):** Gunakan `z.coerce.bigint().positive()` untuk memvalidasi ID dari URL params `[id]` maupun JSON body, mengembalikan `422` / `404` bila format ID tidak valid.
2. **Coercion Klausa `where` Prisma `7.10.1`:** Teruji empiris bahwa `@prisma/adapter-mariadb@7.10.1` menerima nilai `bigint` (`2n`), `number` (`2`), dan `string` (`"2"`) pada filter `BigInt @db.UnsignedBigInt`, sehingga aman saat berinteraksi dengan konversi `Number(id)` ↔ `String(id)` milik Better Auth.
3. **Output JSON API (`src/lib/serializer.ts`):** Gunakan helper serialisasi terpusat (`serializeBigInt` & `parseBigIntId`) sebelum `NextResponse.json(...)` yang mengubah setiap nilai `bigint` menjadi `string` (aman dari kehilangan presisi 53-bit IEEE-754) dan `Date` menjadi ISO-8601 UTC string.

---

## 3. Validasi Empiris Better Auth `1.7.29` & `bcrypt $2y$12$` terhadap Tabel `users` Lama

### 3.1 Temuan Uji Empiris Adapter & Pemetaan Skema
| Aspek | Kondisi Tabel `users` Lama | Kebutuhan Better Auth `1.7.29` | Solusi Tervalidasi Empiris (2026-11-29) |
|---|---|---|---|
| **Primary Key (`id_user`)** | `id_user BIGINT UNSIGNED AUTO_INCREMENT` | `transformOutput` di `@better-auth/core@1.7.29` menimpa `tableSchema["id"]` dan membaca `data["id"]` (uji dengan `user.fields.id = "id_user"` menghasilkan `id: undefined`) | Tetapkan field Prisma `id BigInt @id @default(autoincrement()) @map("id_user") @db.UnsignedBigInt` (kolom SQL tetap `id_user`, semua FK domain utuh) dan set **`advanced.database.generateId: "serial"`**. |
| **Login Identifier** | `username VARCHAR(50) UNIQUE` (tanpa email) | Core model `user` + plugin `username()` butuh `name`, `email` (unique), `emailVerified`, `displayUsername`, `createdAt`, `updatedAt` | Aktifkan plugin `username()`. Petakan `createdAt: "created_at"`, `updatedAt: "updated_at"`, deklarasikan `role`, `is_active`, `must_change_password`, `temporary_password_expires_at` via `user.additionalFields`, dan tambah kolom teknis internal `name`, `email` (`${username}@users.internal`), `email_verified` (`false`), `display_username` (tidak diekspos sebagai login identifier). |
| **Tabel Session, Account & Verification** | Password di `users.password`; sesi di tabel Laravel `sessions` (masuk `externalTables`) | Plugin `username()` (`/sign-in/username`) memanggil `findCredentialAccount(user.id)` pada tabel `account` (`providerId = 'credential'`), bukan membaca `users.password` langsung | Tambah 3 tabel Better Auth (`InnoDB`, `utf8mb4`, `COLLATE utf8mb4_unicode_ci`): `auth_sessions` (`Session`, menghindari bentrok dengan `sessions` legacy), `auth_accounts` (`Account`), dan `auth_verifications` (`Verification`), masing-masing `user_id` FK → `users.id_user` (`onDelete: Cascade`). |
| **Hash Password Legacy (`$2y$12$`)** | Ketiga akun live (`dosen1`, `mhs1`, `admin`) memakai hash bcrypt prefix `$2y$12$` (panjang 60) | Default Better Auth menggunakan `scrypt` pada `account.password` | Teruji langsung dengan **`bcryptjs@3.0.3`**: `compare(password, "$2y$12$...")` mengembalikan `true` secara langsung tanpa wajib konversi `$2y$` → `$2b$`; hash baru `hash(password, 12)` menghasilkan prefix `$2b$12$` (lulus roundtrip). Konfigurasikan `emailAndPassword.password: { hash, verify }` memakai `bcryptjs` cost `12` dan salin `users.password` ke `auth_accounts` saat migrasi. |

### 3.2 Guard Bisnis Autentikasi di Better Auth Hooks
1. **Active Account Guard (`SRS-AUTH-013`):** Hook `databaseHooks.session.create.before` menolak pembuatan sesi jika `user.is_active === false`. Saat Admin menonaktifkan/mengarsipkan akun (`AccountArchiveService`), jalankan penghapusan seluruh sesi di `auth_sessions` + Redis.
2. **Temporary Password Expiry & Forced Rotation (`PRD-TBD-016`):** Hook login menolak jika `must_change_password === true` dan `temporary_password_expires_at < now()`. Jika masih berlaku, sesi diizinkan namun middleware sesi memblokir seluruh halaman/API selain `/account/password`, `PUT /api/account/password`, dan logout (`/api/auth/sign-out` / `/api/auth/logout`).

---

## 4. Validasi Transaksi, Foreign Key, Unique Constraint, dan Optimistic Locking

| Mekanisme | Implementasi di Prisma 7.x + MySQL 8.4 (`InnoDB`) | Validasi Kasus Kritis |
|---|---|---|
| **Transaksi ACID** | `prisma.$transaction(async (tx) => { ... })` dengan propagasi `Prisma.TransactionClient` lintas modul (`EnrollmentService` → `AcademicTaskService` → `NotificationService`). | Kegagalan pembuatan notifikasi atau distribusi progres membatalkan pembuatan tugas/enrollment secara atomik. |
| **Foreign Key (`RESTRICT`)** | Seluruh 19 relasi domain memakai `onDelete: Restrict, onUpdate: Restrict` di `schema.prisma` dan InnoDB. | Hard delete parent (`users`, `mahasiswa`, `guru_dosen`, `mata_kuliah`, `tugas`) diblokir DB bila memiliki riwayat (`T-ARCH-03`). |
| **Unique Constraints & Idempotency** | `@@unique` pada `mahasiswa_mata_kuliah_periode_unique`, `tugas_akademik_progress_unique`, dan `notifikasi_dedup_unique` (`(id_user, dedup_key)`). | Distribusi tugas & notifikasi memakai `tx.<model>.createMany({ data, skipDuplicates: true })` (`INSERT IGNORE`), sehingga pemanggilan ulang/retry BullMQ 100% idempotent. |
| **Optimistic Locking (`row_version`)** | Kolom `row_version INT UNSIGNED DEFAULT 1` pada `mata_kuliah`, `tugas`, `aktivitas_belajar`, dan `tugas_akademik_progress`. | Setiap update di dalam transaksi memakai `updateMany({ where: { id_..., row_version }, data: { ..., row_version: { increment: 1 } } })`. Jika `count === 0`, lempar `ConflictError` → HTTP `409 Conflict` (`T-ACAD-09`, `T-TASK-04`). |

---

## 5. Strategi Migrasi Data Laravel ke Next.js (`Replace` Strategy)

### 5.1 Evaluasi Tabel Infrastruktur Laravel vs Penggantinya
Sesuai keputusan bahwa **strategi migrasi tetap `Replace`** dan **tabel infrastruktur Laravel dievaluasi berdasarkan fungsi penggantinya**:

| Tabel Legacy Laravel | Fungsi Lama | Pengganti pada Arsitektur Next.js | Keputusan Evaluasi |
|---|---|---|---|
| `sessions` | Menyimpan PHP serialized session Laravel | **Better Auth `1.7.29`** (`auth_sessions`, `auth_verifications`) + **Redis 8** cache | **Pensiunkan & Drop** saat cutover (user login ulang ke sesi Better Auth baru; dilindungi `externalTables` selama fase pra-cutover) |
| `cache`, `cache_locks` | Cache & lock aplikasi Laravel | **Redis 8 (`8.0.6`)** (`ioredis 6.1.0`) | **Pensiunkan & Drop** (dilindungi `externalTables` pra-cutover) |
| `jobs`, `job_batches`, `failed_jobs` | Antrean background Laravel DB queue | **BullMQ `6.7.10` + Redis `8.0.6`** | **Pensiunkan & Drop** setelah memastikan tidak ada pending job |
| `migrations` | Riwayat migrasi Laravel | **`_prisma_migrations`** (**Prisma Migrate `7.10.1`**) | **Pensiunkan & Drop** setelah baseline Prisma Migrate di-resolve |
| **12 Tabel Domain Bisnis** | Seluruh data akademik, tugas, belajar, akun, notifikasi | Tetap di **MySQL 8.4 (`db_manajemen_akademik`)** dikelola **Prisma `7.10.1`** | **Dipertahankan & Dimigrasi** |

### 5.2 Urutan Eksekusi Migrasi Data (Zero-Data-Loss Cutover Runbook)
1. **Backup Penuh:** Jalankan `mysqldump --single-transaction --routines --triggers db_manajemen_akademik > pre-cutover-backup.sql` sebelum menyentuh skema.
2. **Pembersihan Anomali Data Legacy (Jika Ada Data Uji/Demo):**
   - Periksa dan bersihkan anomali `DemoDataSeeder` (baris `tugas` bertipe `academic` dengan `id_mahasiswa_pemilik IS NOT NULL` / `id_status IS NOT NULL` serta `notifikasi.dedup_key` non-standar).
3. **Baseline Skema Prisma `7.10.1` (`Prisma Migrate`):**
   - Bangkitkan migrasi transisi yang menambahkan kolom internal Better Auth (`name`, `email`, `email_verified`, `display_username`) pada `users` serta membuat tabel `auth_sessions`, `auth_accounts`, dan `auth_verifications` (`InnoDB`, `utf8mb4`, `COLLATE utf8mb4_unicode_ci`), lalu tandai baseline pada `_prisma_migrations`.
4. **Migrasi Kredensial Akun ke Better Auth:**
   - Jalankan skrip idempotent TypeScript (`scripts/migrate-auth-credentials.ts`) dalam transaksi:
     - Isi `email = ${username}@users.internal`, `name = coalesce(mahasiswa.nama_lengkap, guru_dosen.nama_lengkap, username)`, `display_username = username` pada tabel `users`.
     - Salin setiap akun ke `auth_accounts` dengan `provider_id = 'credential'`, `account_id = CAST(id_user AS CHAR)`, dan `password = users.password` (hash bcrypt `$2y$12$` tetap utuh dan terverifikasi kompatibel langsung oleh `bcryptjs@3.0.3`).
5. **Penghapusan Tabel Infrastruktur Laravel & Verifikasi Paritas:**
   - Drop 7 tabel infrastruktur Laravel (`sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `migrations`).
   - Verifikasi `COUNT(*)` pada seluruh 12 tabel domain sebelum vs sesudah cutover identik 100%, uji login akun lama (Mahasiswa, Guru/Dosen, Admin) serta temporary password lewat Better Auth, lalu nyalakan layanan Next.js + BullMQ Worker.

---

## 6. Validasi Empiris BullMQ `6.7.10` + Redis `8.0.6` & Finalisasi Zod `4.6.7` (2026-11-29)

### 6.1 Hasil Uji Live BullMQ `6.7.10` + `ioredis` `6.1.0` + Redis `8.0.6`
- **Konfigurasi Server Redis Live:** `redis_version: 8.0.6`, `tcp_port: 6379`, `maxmemory-policy: noeviction` (sesuai rekomendasi resmi BullMQ agar job/state tidak ter-evict saat memori penuh).
- **Syarat Koneksi Worker:** Klien `ioredis` untuk `Worker` dan `QueueEvents` wajib menyertakan `maxRetriesPerRequest: null`.
- **Hasil Uji Spike Terisolasi:**
  - `Queue` + `Worker` + `QueueEvents` berhasil memproses job (`jobId: '1'`) hingga status selesai (`waitUntilFinished`).
  - `queue.upsertJobScheduler` + `queue.getJobSchedulers` + `queue.removeJobScheduler` berhasil membuat, membaca (`schedulerCountAfterUpsert: 1`), dan menghapus job scheduler terjadwal pada Redis `8.0.6`.
  - Kebersihan namespace diverifikasi: seluruh key prefix uji dibersihkan kembali (`0` key tersisa).

### 6.2 Keputusan Finalisasi Versi `Zod` (`3.25.76` → `^4.5.4` / `4.6.7`)
- **`better-auth@1.7.29`** membawa dependensi **`zod@^4.5.4`** (terresolusi ke `4.6.7`).
- Pada kode aplikasi `project/src/` saat ini, `zod` (`3.25.76` di `package.json`) baru digunakan pada satu file yaitu `src/lib/env.ts` (`z.object`, `z.string().min().default()`, `z.enum()`, `z.string().url()`, `z.coerce.number().int().positive()`).
- **Keputusan:** Sebelum membangun modul fitur dan validasi domain di Phase 2C/2D, paket `zod` di `project/package.json` di-upgrade ke **`^4.5.4`** (`4.6.7`) agar aplikasi dan Better Auth berbagi satu versi Zod tanpa duplikasi dependensi di `node_modules`.
