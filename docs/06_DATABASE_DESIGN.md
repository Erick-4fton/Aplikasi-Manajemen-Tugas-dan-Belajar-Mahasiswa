# 06 — DATABASE DESIGN

| Metadata | Value |
|---|---|
| Document ID | DOC-06 |
| Version | 2.2.0 |
| Status | Approved & Synchronized Baseline — SDLC Stage 4 (v2.2.0) |
| Parent | `02_SRS.md` (v2.2.0), `07_SYSTEM_ARCHITECTURE.md` (v2.2.0) |
| Database | MySQL `8.4 LTS` (`8.4.13`, bukan PostgreSQL/MariaDB) |
| Storage Engine & Charset | `InnoDB`, `utf8mb4` (`utf8mb4_unicode_ci`) |
| Database name | `db_manajemen_akademik` (`12` Tabel Domain Bisnis + `3` Tabel Stateful Auth = `15` Tabel Aktif) |
| DDL & Schema Artifacts | `prisma/schema.prisma`, `prisma/baseline-reference.sql`, `prisma/migrations/0001..0003` |
| ORM & Migration | Prisma ORM `7.10.1` (`@prisma/adapter-mariadb@7.10.1`, `prisma.config.ts`, **Prisma Migrate**) |
| Database Access | Server-side only (Node.js `22 LTS`) |

## 1. Purpose and principles

This document describes the logical relational model and **Prisma ORM** mapping for the **Next.js + TypeScript** web application. All 12 domain entities and approved business constraints from the audited MySQL baseline are preserved.

Principles:
- **MySQL 8.4 LTS** (`8.4.13`, `InnoDB`, `utf8mb4`, `db_manajemen_akademik`) is the central source of truth (not PostgreSQL or MariaDB).
- **Prisma ORM `7.10.1`** (`prisma.config.ts`, `prisma-client` ESM generator, `@prisma/adapter-mariadb`) manages schema definitions (`prisma/schema.prisma`), migrations (**Prisma Migrate**), type-safe queries, and transactions (`prisma.$transaction`).
- Database access is strictly **Server-side only** (Next.js Node.js runtime, Services, BullMQ Workers).
- **Zod `4.6.7`** (`^4.5.4`) handles input validation in the TypeScript server layer before Prisma persistence.
- Foreign keys (`onDelete: Restrict`) and unique constraints protect integrity.
- Historical progress must not be cascaded away.
- Archive rather than destructive deletion where approved.
- Avoid universal `row_version`; optimistic locking is applied selectively per entity/operation.
- Under the **Replace** migration strategy, all 12 domain business tables are preserved and migrated; the 7 legacy Laravel infrastructure tables (`sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `migrations`) are protected via `externalTables` pra-cutover, lalu **retired/dropped** saat cutover karena fungsinya berpindah ke **Better Auth `1.7.29`** (`auth_sessions`, `auth_accounts`, `auth_verifications`), **Redis `8` + BullMQ `6.7.10`**, dan **`_prisma_migrations`** (**Prisma Migrate**).

## 2. Entity inventory & Prisma model mapping

| MySQL Table | Prisma Model | Purpose |
|---|---|---|
| `users` | `User` | Authentication account, username, password hash, role, active state, temp password lifecycle |
| `mahasiswa` | `Mahasiswa` | Student profile and NPM |
| `guru_dosen` | `GuruDosen` | Lecturer profile and NIP |
| `mata_kuliah` | `MataKuliah` | Course master and assigned lecturer |
| `prioritas` | `Prioritas` | Priority reference (`Rendah`, `Sedang`, `Tinggi`) |
| `status_tugas` | `StatusTugas` | Task/progress status reference (`Belum Dikerjakan`, `Sedang Dikerjakan`, `Selesai`) |
| `status_belajar` | `StatusBelajar` | Study activity status reference (`Direncanakan`, `Sedang Berlangsung`, `Selesai`) |
| `tugas` | `Tugas` | Shared task definition table with personal/academic discriminator |
| `aktivitas_belajar` | `AktivitasBelajar` | Student-owned study activity |
| `mahasiswa_mata_kuliah` | `Enrollment` | Student-course enrollment (`@@map("mahasiswa_mata_kuliah")`) |
| `tugas_akademik_progress` | `ProgresTugasAkademik` | Per-student progress for academic task (`@@map("tugas_akademik_progress")`) |
| `notifikasi` | `Notifikasi` | Persisted in-app notifications |
| `notifikasi_preferensi` | — | **Ditunda dari MVP** (`USER-DECIDED`, `PRD-TBD-018`) |

## 3. Logical relationships & cardinality (ERD)

### 3.1 Ringkasan Kardinalitas Relasi
- **One-to-One (`1:1`):**
  - `users` (`1`) ↔ `mahasiswa` (`0..1`) melalui `mahasiswa.id_user` (`UNIQUE`).
  - `users` (`1`) ↔ `guru_dosen` (`0..1`) melalui `guru_dosen.id_user` (`UNIQUE`).
- **One-to-Many (`1:N`):**
  - `users` (`1`) → `auth_sessions` (`N`), `auth_accounts` (`N`), `notifikasi` (`N`), `tugas` (`N` sebagai creator), `tugas_akademik_progress` (`N` sebagai aktor pengubah terakhir).
  - `guru_dosen` (`1`) → `mata_kuliah` (`N`) dan `tugas` (`N` untuk `task_type = 'academic'`).
  - `mahasiswa` (`1`) → `tugas` (`N` untuk `task_type = 'personal'`) dan `aktivitas_belajar` (`N`).
  - `prioritas` (`1`) → `tugas` (`N`); `status_tugas` (`1`) → `tugas` (`N`) & `tugas_akademik_progress` (`N`); `status_belajar` (`1`) → `aktivitas_belajar` (`N`).
- **Many-to-Many (`M:N`) yang Dipecah Menggunakan Tabel Perantara (*Pivot / Associative Entity*):**
  - `mahasiswa` (`M`) ↔ `mata_kuliah` (`N`) dipecah menjadi tabel perantara **`mahasiswa_mata_kuliah`** dengan kunci unik komposit `(id_mahasiswa, id_mata_kuliah, tahun_akademik, semester)`.
  - `tugas` akademik (`M`) ↔ `mahasiswa` (`N`) dipecah menjadi tabel perantara **`tugas_akademik_progress`** dengan kunci unik komposit `(id_tugas, id_mahasiswa)`.

```mermaid
erDiagram
    USERS ||--o| MAHASISWA : "1:1 profile"
    USERS ||--o| GURU_DOSEN : "1:1 profile"
    USERS ||--o{ AUTH_SESSIONS : "1:N session"
    USERS ||--o{ AUTH_ACCOUNTS : "1:N credential"
    USERS ||--o{ NOTIFIKASI : "1:N inbox"
    USERS ||--o{ TUGAS : "1:N creator"
    USERS ||--o{ TUGAS_AKADEMIK_PROGRESS : "1:N updated_by"

    GURU_DOSEN ||--o{ MATA_KULIAH : "1:N teaches"
    GURU_DOSEN ||--o{ TUGAS : "1:N authors_academic"

    MAHASISWA ||--o{ MAHASISWA_MATA_KULIAH : "M:N pivot"
    MATA_KULIAH ||--o{ MAHASISWA_MATA_KULIAH : "M:N pivot"

    MATA_KULIAH ||--o{ TUGAS : "1:N course_context"
    MATA_KULIAH ||--o{ AKTIVITAS_BELAJAR : "1:N optional_course"

    MAHASISWA ||--o{ TUGAS : "1:N owns_personal"
    MAHASISWA ||--o{ AKTIVITAS_BELAJAR : "1:N owns_study"

    TUGAS ||--o{ TUGAS_AKADEMIK_PROGRESS : "M:N pivot"
    MAHASISWA ||--o{ TUGAS_AKADEMIK_PROGRESS : "M:N pivot"

    PRIORITAS ||--o{ TUGAS : "1:N ref"
    STATUS_TUGAS ||--o{ TUGAS : "1:N personal_status"
    STATUS_TUGAS ||--o{ TUGAS_AKADEMIK_PROGRESS : "1:N progress_status"
    STATUS_BELAJAR ||--o{ AKTIVITAS_BELAJAR : "1:N study_status"
```

## 4. Table definitions & Prisma mapping rules

### 4.1 `users` (`model User`) & Better Auth Tables (`auth_sessions`, `auth_accounts`, `auth_verifications`)
- `id`: `BigInt @id @default(autoincrement()) @map("id_user") @db.UnsignedBigInt` *(kolom MySQL tetap `id_user`; penamaan field Prisma `id` wajib agar `transformOutput` Better Auth `1.7.29` terbaca benar saat `advanced.database.generateId: "serial"`)*.
- `username`: `String @unique @db.VarChar(50)`
- `password`: `String @db.VarChar(255)` (bcrypt hash legacy `$2y$12$` dipertahankan sementara saat transisi; disalin ke `auth_accounts.password` pada cutover)
- `role`: `Role` enum (`mahasiswa`, `guru_dosen`, `admin`)
- `is_active`: `Boolean @default(true)`
- `must_change_password`: `Boolean @default(false)`
- `temporary_password_expires_at`: `DateTime?`
- Kolom teknis internal **Better Auth** (`name`, `email` sintetis internal `${username}@users.internal`, `email_verified`, `display_username` — **tidak pernah diekspos sebagai login identifier**)
- `created_at`, `updated_at`: `DateTime?` (dipetakan ke `createdAt: "created_at"`, `updatedAt: "updated_at"` pada konfigurasi Better Auth `user.fields`, sedangkan field bisnis tambahan dideklarasikan di `user.additionalFields`)
- Tabel pendamping **Better Auth `1.7.29`** (`InnoDB`, `utf8mb4`, `COLLATE utf8mb4_unicode_ci` agar cocok dengan `users`):
  - `auth_sessions` (`model Session`, menghindari konflik dengan tabel infrastruktur legacy `sessions`): `id` (`BigInt @id @default(autoincrement()) @db.UnsignedBigInt`), `user_id` (`BigInt @db.UnsignedBigInt` FK → `users.id_user`, `onDelete: Cascade`), `token` (`String @unique`), `expires_at`, `ip_address?`, `user_agent?`, timestamps.
  - `auth_accounts` (`model Account`): `id` (`BigInt @id @default(autoincrement()) @db.UnsignedBigInt`), `user_id` (`BigInt @db.UnsignedBigInt` FK → `users.id_user`, `onDelete: Cascade`), `account_id`, `provider_id` (`'credential'`), `password?`, timestamps *(plugin `username()` membaca password dari baris `'credential'` di tabel ini)*.
  - `auth_verifications` (`model Verification`): `id` (`BigInt @id @default(autoincrement()) @db.UnsignedBigInt`), `identifier`, `value`, `expires_at`, `created_at`, `updated_at`.
  - Konfigurasi wajib Better Auth: `advanced.database.generateId: "serial"` agar seluruh ID memakai `BIGINT UNSIGNED` auto-increment dari MySQL, dan verifier `bcryptjs@3.0.3` (`emailAndPassword.password: { hash, verify }`) memverifikasi langsung `$2y$12$` legacy serta membuat hash `$2b$12$` untuk password baru.

### 4.2 `mahasiswa` (`model Mahasiswa`)
- `id_mahasiswa`: `BigInt @id @default(autoincrement()) @db.UnsignedBigInt`
- `id_user`: `BigInt @unique @db.UnsignedBigInt` (FK → `users.id_user`, `onDelete: Restrict`)
- `npm`: `String @unique @db.VarChar(20)`
- `nama_lengkap`: `String @db.VarChar(100)`
- `is_archived`: `Boolean @default(false)`
- `tanggal_arsip`: `DateTime?`
- `created_at`, `updated_at`: `DateTime?`

Archive (`USER-DECIDED`, `PRD-TBD-025`):
- Arsip menetapkan `is_archived = true`, `tanggal_arsip = new Date()`, serta menonaktifkan `users.is_active = false` dalam satu `prisma.$transaction`.
- Restore menetapkan `is_archived = false`, `tanggal_arsip = null`, `users.is_active = true`, dan **tidak** membuat progres susulan.

### 4.3 `guru_dosen` (`model GuruDosen`)
- `id_guru_dosen`: `BigInt @id @default(autoincrement()) @db.UnsignedBigInt`
- `id_user`: `BigInt @unique @db.UnsignedBigInt` (FK → `users.id_user`, `onDelete: Restrict`)
- `nip_guru`: `String @unique @db.VarChar(30)`
- `nama_lengkap`: `String @db.VarChar(100)`
- `is_archived`: `Boolean @default(false)`
- `tanggal_arsip`: `DateTime?`
- `created_at`, `updated_at`: `DateTime?`

Archive (`USER-DECIDED`, `PRD-TBD-025`):
- Dosen hanya dapat diarsipkan jika tidak memiliki `mata_kuliah` dengan `is_archived = false`.

### 4.4 `mata_kuliah` (`model MataKuliah`)
- `id_mata_kuliah`: `BigInt @id @default(autoincrement()) @db.UnsignedBigInt`
- `kode_mata_kuliah`: `String @unique @db.VarChar(20)`
- `nama_mata_kuliah`: `String @db.VarChar(100)`
- `guru_dosen_id`: `BigInt @db.UnsignedBigInt` (FK → `guru_dosen.id_guru_dosen`, `onDelete: Restrict`)
- `is_archived`: `Boolean @default(false)`
- `tanggal_arsip`: `DateTime?`
- `row_version`: `Int @default(1) @db.UnsignedInt`
- `created_at`, `updated_at`: `DateTime?`
- Index: `@@index([guru_dosen_id, is_archived])`

### 4.5 Reference tables
- `prioritas` (`model Prioritas`): `id_prioritas` (`BigInt` PK), `nama_prioritas` (`VarChar(20)` unique: `Rendah`, `Sedang`, `Tinggi`).
- `status_tugas` (`model StatusTugas`): `id_status` (`BigInt` PK), `nama_status` (`VarChar(30)` unique: `Belum Dikerjakan`, `Sedang Dikerjakan`, `Selesai`).
- `status_belajar` (`model StatusBelajar`): `id_status_belajar` (`BigInt` PK), `nama_status` (`VarChar(30)` unique: `Direncanakan`, `Sedang Berlangsung`, `Selesai`).

### 4.6 `tugas` (`model Tugas`)
- `id_tugas`: `BigInt @id @default(autoincrement()) @db.UnsignedBigInt`
- `id_mata_kuliah`: `BigInt? @db.UnsignedBigInt` (nullable untuk personal, wajib untuk academic)
- `id_prioritas`: `BigInt @db.UnsignedBigInt`
- `id_status`: `BigInt? @db.UnsignedBigInt` (wajib untuk personal, null untuk academic definition)
- `id_user`: `BigInt @db.UnsignedBigInt` (`@relation("TugasCreator")`)
- `id_pembuat_guru_dosen`: `BigInt? @db.UnsignedBigInt` (`@relation("TugasLecturerCreator")`)
- `id_mahasiswa_pemilik`: `BigInt? @db.UnsignedBigInt` (`@relation("TugasStudentOwner")`)
- `task_type`: `TaskType` enum (`personal`, `academic`)
- `judul_tugas`: `String @db.VarChar(150)`
- `deskripsi`: `String? @db.Text`
- `deadline`: `DateTime @db.DateTime(0)` (wajib, `REC-14`)
- `is_closed`: `Boolean @default(false)`
- `is_archived`: `Boolean @default(false)`
- `tanggal_arsip`: `DateTime?`
- `row_version`: `Int @default(1) @db.UnsignedInt`
- Indexes:
  - `@@index([id_mahasiswa_pemilik, task_type, is_archived], map: "tugas_pemilik_archived_index")`
  - `@@index([id_pembuat_guru_dosen, task_type, is_closed, is_archived], map: "tugas_pembuat_index")`
  - `@@index([id_mata_kuliah, task_type, is_closed, is_archived], map: "tugas_mata_kuliah_index")`

Rules:
- Personal: owned by Mahasiswa (`id_mahasiswa_pemilik`), course optional, has `id_status`.
- Academic: authored by Guru/Dosen (`id_pembuat_guru_dosen` & `id_user` milik dosen), course required and must be taught by that lecturer, `id_mahasiswa_pemilik = null`, `id_status = null`.
- Academic priority default is `Sedang`; lecturer may change it.
- Zod + domain service validates cross-table ownership invariants.

### 4.7 `aktivitas_belajar` (`model AktivitasBelajar`)
- `id_aktivitas`: `BigInt @id @default(autoincrement()) @db.UnsignedBigInt`
- `id_mata_kuliah`: `BigInt? @db.UnsignedBigInt`
- `id_status_belajar`: `BigInt @db.UnsignedBigInt`
- `id_mahasiswa`: `BigInt @db.UnsignedBigInt` (REC-02)
- `judul_aktivitas`: `String @db.VarChar(150)`
- `materi_belajar`: `String? @db.Text`
- `waktu_mulai`: `DateTime @db.DateTime(0)`
- `durasi_menit`: `Int @db.UnsignedSmallInt` (`> 0` divalidasi Zod & service)
- `tanggal_dibuat`: `DateTime @db.Date`
- `is_archived`: `Boolean @default(false)`
- `tanggal_arsip`: `DateTime?`
- `row_version`: `Int @default(1) @db.UnsignedInt`
- Index: `@@index([id_mahasiswa, is_archived, waktu_mulai], map: "aktivitas_belajar_owner_index")`

### 4.8 `mahasiswa_mata_kuliah` (`model Enrollment`)
- `id_mahasiswa_mata_kuliah`: `BigInt @id @default(autoincrement()) @db.UnsignedBigInt`
- `id_mahasiswa`: `BigInt @db.UnsignedBigInt`
- `id_mata_kuliah`: `BigInt @db.UnsignedBigInt`
- `tahun_akademik`: `String @db.VarChar(9)`
- `semester`: `Semester` enum (`Ganjil`, `Genap`)
- `tanggal_daftar`: `DateTime @db.Date`
- `status`: `EnrollmentStatus` enum (`Terdaftar`, `Ditolak`, `Dibatalkan`, `Selesai`)
- `created_at`, `updated_at`: `DateTime?`
- Unique: `@@unique([id_mahasiswa, id_mata_kuliah, tahun_akademik, semester], map: "mahasiswa_mata_kuliah_periode_unique")`
- Indexes: `@@index([id_mahasiswa, status])`, `@@index([id_mata_kuliah, status])`

Lifecycle:
- `Dibatalkan` and `Selesai` rows are retained.
- Only `Terdaftar` receives new academic task progress.
- Same-period reactivation updates `status` to `Terdaftar` without overwriting `tanggal_daftar` (REC-05); `Ditolak` cannot be reactivated in MVP (REC-04).

### 4.9 `tugas_akademik_progress` (`model ProgresTugasAkademik`)
- `id_progress`: `BigInt @id @default(autoincrement()) @db.UnsignedBigInt`
- `id_tugas`: `BigInt @db.UnsignedBigInt`
- `id_mahasiswa`: `BigInt @db.UnsignedBigInt`
- `id_status`: `BigInt @db.UnsignedBigInt`
- `id_user_diubah_oleh`: `BigInt @db.UnsignedBigInt` (`@relation("ProgressUpdatedBy")`)
- `tanggal_ubah`: `DateTime @db.DateTime(0)`
- `row_version`: `Int @default(1) @db.UnsignedInt`
- Unique: `@@unique([id_tugas, id_mahasiswa], map: "tugas_akademik_progress_unique")`
- Indexes: `@@index([id_mahasiswa, id_status])`, `@@index([id_tugas, id_status])`

### 4.10 `notifikasi` (`model Notifikasi`)
- `id_notifikasi`: `BigInt @id @default(autoincrement()) @db.UnsignedBigInt`
- `id_user`: `BigInt @db.UnsignedBigInt`
- `tipe`: `String @db.VarChar(50)`
- `judul`: `String @db.VarChar(150)`
- `pesan`: `String @db.Text`
- `resource_type`: `String? @db.VarChar(50)`
- `resource_id`: `BigInt? @db.UnsignedBigInt`
- `is_read`: `Boolean @default(false)`
- `read_at`: `DateTime?`
- `dedup_key`: `String @db.VarChar(191)`
- `tanggal_dibuat`: `DateTime @db.DateTime(0)`
- Unique: `@@unique([id_user, dedup_key], map: "notifikasi_dedup_unique")`
- Indexes:
  - `@@index([id_user, is_read, tanggal_dibuat], map: "notifikasi_inbox_index")`
  - `@@index([tanggal_dibuat], map: "notifikasi_retention_index")`

Dedup keys (`PRD-TBD-018`):
- `academic_task_assigned:{id_tugas}:{id_mahasiswa}`
- `academic_task_deadline:{id_tugas}:{id_mahasiswa}:{deadline_date_wib}`
- `study_activity_reminder:{id_aktivitas}:{id_mahasiswa}:{waktu_mulai_utc}`

## 5. Catatan kompatibilitas Prisma & MySQL

1. **Penanganan `BigInt` (`BIGINT UNSIGNED`)**:
   - Seluruh PK/FK pada skema eksisting bertipe `BIGINT UNSIGNED` dan dipetakan Prisma menjadi tipe `BigInt` TypeScript.
   - Layer API/DTO serializer wajib mengonversi `BigInt` ke `string` (atau `number` jika aman dalam rentang 53-bit) sebelum serialisasi JSON agar tidak terjadi `TypeError: Do not know how to serialize a BigInt`.
2. **Disambiguasi `@relation`**:
   - Karena `User` berelasi dengan `Tugas` (creator), `ProgresTugasAkademik` (`diubahOleh`), `Mahasiswa`, `GuruDosen`, dan `Notifikasi`, wajib memakai nama `@relation("...")` eksplisit pada `schema.prisma`.
3. **Optimistic Locking via Prisma**:
   - Prisma tidak melakukan pengecekan `row_version` secara otomatis pada `update()`. Implementasi TypeScript wajib memakai pola:
     ```ts
     const result = await tx.tugas.updateMany({
       where: { id_tugas: id, row_version: input.rowVersion },
       data: { ...fields, row_version: { increment: 1 } },
     });
     if (result.count === 0) throw new ConflictError('Data telah diubah pada sesi lain.');
     ```
4. **Distribusi Idempotent via Prisma**:
   - Gunakan `tx.progresTugasAkademik.createMany({ data: rows, skipDuplicates: true })` dan `tx.notifikasi.createMany({ data: notifRows, skipDuplicates: true })`.
5. **Koneksi Cold-Start MySQL `8.4` (`caching_sha2_password`) & `@prisma/adapter-mariadb`**:
   - Saat MySQL `8.4` baru restart dengan cache autentikasi kosong, koneksi non-TLS dari `@prisma/adapter-mariadb` wajib menyertakan `?allowPublicKeyRetrieval=true` pada `DATABASE_URL` di environment dev lokal agar terhindar dari `ER_CANNOT_RETRIEVE_RSA_KEY`. Pada staging/produksi wajib memakai koneksi TLS/SSL.

## 6. Concurrency policy — per data type

| Entity/operation | Baseline protection | Optimistic locking? |
|---|---|---|
| Student personal task update | ownership check + Zod + `$transaction` + `row_version` (`updateMany`) | Ya (`row_version`) |
| Academic task definition | lecturer-course policy + `$transaction` + `row_version` (`updateMany`) | Ya (`tugas.row_version`, `mata_kuliah.row_version`) |
| Academic progress | unique key + `$transaction` + `row_version` (`updateMany`) | Ya (`row_version`) |
| Enrollment create/reactivate | composite unique key + `$transaction` + idempotent handling | Tidak |
| Academic task distribution | `$transaction` + unique `(id_tugas,id_mahasiswa)` + `createMany({ skipDuplicates: true })` | Tidak |
| Study activity | ownership + Zod + `$transaction` + `row_version` (`updateMany`) | Ya (`row_version`) |
| Notification read state | atomic `updateMany` scoped by `id_user` | Tidak |

## 7. Seed data (`prisma/seed.ts`)

Reference seed values (idempotent `upsert`):
- `Prioritas`: `Rendah`, `Sedang`, `Tinggi`.
- `StatusTugas`: `Belum Dikerjakan`, `Sedang Dikerjakan`, `Selesai`.
- `StatusBelajar`: `Direncanakan`, `Sedang Berlangsung`, `Selesai`.
- Roles: `mahasiswa`, `guru_dosen`, `admin`.

> **Temuan Audit (`15_LEGACY_AUDIT_REPORT.md`)**: `DemoDataSeeder.php` pada repository Laravel legacy memiliki bug data (tugas akademik diisi `id_mahasiswa_pemilik` dan `id_status`, serta `dedup_key` notifikasi tidak mengikuti standar `NotificationService`). Pada `prisma/seed.ts` baru, data demo harus mematuhi kontrak §4.6 dan §4.10 secara ketat.

## 8. Transaction boundaries

Gunakan `prisma.$transaction(async (tx) => ...)` untuk:
1. Student registration + profile + account creation.
2. Lecturer account + profile creation.
3. Course create/update and lecturer assignment.
4. Enrollment create/reactivation + late task progress distribution.
5. Academic task create + initial progress distribution (+ enqueue/create notification event).
6. Academic task close.
7. Progress correction.
8. Archive/restore akun Mahasiswa dan Guru/Dosen, termasuk pengecekan mata kuliah aktif dosen.
9. Archive operations affecting related state.
10. Pembuatan notifikasi dan cleanup retensi 90 hari di worker BullMQ.

## 9. Strategi migrasi data Laravel → Next.js (`Replace` Strategy)

1. **Tabel Domain Bisnis (12 Tabel):** Dipertahankan utuh pada MySQL 8.4 LTS (`InnoDB`, `utf8mb4`). Data anomali hasil `DemoDataSeeder` (bila ada) dibersihkan sebelum cutover.
2. **Migrasi Kredensial ke Better Auth (`1.7.29`):** Tambahkan kolom internal `users` (`name`, `email` sintetis non-login, `email_verified`, `display_username`), buat tabel `auth_sessions`, `auth_accounts`, dan `auth_verifications` (`COLLATE utf8mb4_unicode_ci`, `user_id BIGINT UNSIGNED`), petakan `User.id @map("id_user")` dengan `generateId: "serial"`, dan salin hash bcrypt `$2y$12$` dari `users.password` ke `auth_accounts` (`provider_id = 'credential'`, kompatibel langsung dengan `bcryptjs@3.0.3`).
3. **Evaluasi & Penghentian 7 Tabel Infrastruktur Laravel:**
   - `sessions` → digantikan `auth_sessions` + Redis 8 (`8.0.6`).
   - `cache`, `cache_locks` → digantikan Redis 8 (`ioredis 6.1.0`).
   - `jobs`, `job_batches`, `failed_jobs` → digantikan BullMQ `6.7.10` + Redis 8.
   - `migrations` → digantikan `_prisma_migrations` (**Prisma Migrate `7.10.1`**).
   Ketujuh tabel infrastruktur tersebut di-drop pada tahap cutover setelah backup `mysqldump` dan verifikasi paritas jumlah baris 12 tabel domain. (Detail lengkap di `16_BASELINE_TECHNICAL_VALIDATION.md` §5).

---

## 10. Analisis Normalisasi Data (`UNF → 1NF → 2NF → 3NF`)

Skema `db_manajemen_akademik` dirancang memenuhi bentuk **Third Normal Form (`3NF`)** guna mencegah redundansi penyimpanan serta anomali pada operasi `INSERT`, `UPDATE`, dan `DELETE`:

1. **First Normal Form (`1NF` — Atomisitas & Eliminasi Kelompok Berulang):**
   - Seluruh kolom pada ke-15 tabel menyimpan nilai skalar atomik tunggal (tidak ada kolom daftar CSV seperti `daftar_npm_mahasiswa` di dalam tabel `mata_kuliah` atau `tugas`).
   - Kelompok berulang hubungan *mahasiswa–mata kuliah* dipisahkan ke baris individual di `mahasiswa_mata_kuliah`, dan kelompok berulang *progres per mahasiswa pada suatu tugas akademik* dipisahkan ke baris individual di `tugas_akademik_progress`.

2. **Second Normal Form (`2NF` — Eliminasi Ketergantungan Fungsional Parsial):**
   - Pada relasi *Many-to-Many* **Enrollment** yang memiliki kunci kandidat komposit `(id_mahasiswa, id_mata_kuliah, tahun_akademik, semester)`, atribut milik mahasiswa (`npm`, `nama_lengkap`) tetap berada di tabel `mahasiswa`, dan atribut milik mata kuliah (`kode_mata_kuliah`, `nama_mata_kuliah`, `guru_dosen_id`) tetap berada di tabel `mata_kuliah`. Tabel `mahasiswa_mata_kuliah` hanya menyimpan atribut yang bergantung penuh pada keseluruhan kombinasi pendaftaran (`tanggal_daftar`, `status`).
   - Pada relasi *Many-to-Many* **Progres Tugas Akademik** `(id_tugas, id_mahasiswa)`, atribut definisi tugas (`judul_tugas`, `deskripsi`, `deadline`, `id_prioritas`, `is_closed`) disimpan **satu kali** di tabel `tugas` (tidak diduplikasi per mahasiswa), sedangkan `tugas_akademik_progress` hanya menyimpan atribut yang bergantung penuh pada pasangan `(id_tugas, id_mahasiswa)` yaitu `id_status`, `id_user_diubah_oleh`, `tanggal_ubah`, dan `row_version`.
   - **Pencegahan Anomali:** Ketika dosen memperbarui `judul_tugas` atau `deadline` sebuah tugas akademik yang diikuti 50 mahasiswa, sistem hanya melakukan `UPDATE` pada **1 baris** di tabel `tugas` tanpa risiko inkonsistensi antar-mahasiswa (*bebas Update Anomaly*).

3. **Third Normal Form (`3NF` — Eliminasi Ketergantungan Transitif):**
   - Atribut profil spesifik peran dipisahkan dari tabel autentikasi `users`: atribut akademik mahasiswa (`npm`, `nama_lengkap`, `is_archived`) ditempatkan di `mahasiswa`, sedangkan atribut dosen (`nip_guru`, `nama_lengkap`, `is_archived`) ditempatkan di `guru_dosen`, sehingga akun `admin` di `users` tidak menghasilkan kolom-kolom `NULL` transitif.
   - Label domain referensi dipisahkan menjadi tabel master ternormalisasi (`prioritas`, `status_tugas`, `status_belajar`) yang dirujuk melalui *Foreign Key* `BIGINT UNSIGNED`. Perubahan label atau urutan referensi tidak pernah membutuhkan pemindaian massal pada tabel transaksi `tugas`, `tugas_akademik_progress`, maupun `aktivitas_belajar`.
   - Seluruh relasi domain menggunakan `ON DELETE RESTRICT` + mekanisme *soft-archive* (`is_archived`), sehingga penghapusan/pembatalan KRS tidak pernah memicu *Delete Anomaly* yang melenyapkan riwayat progres mahasiswa.

---

## 11. Kamus Data Lengkap (*Complete Data Dictionary* — 15 Tabel MySQL 8.4)

Seluruh tabel menggunakan *storage engine* **`InnoDB`** dan *character set / collation* **`utf8mb4` / `utf8mb4_unicode_ci`**.

### 11.1 Tabel `users` (Akun Autentikasi Utama)
| Kolom | Tipe Data Fisik | Null? | Key / Constraint | Default | Deskripsi |
|---|---|---|---|---|---|
| `id_user` | `BIGINT UNSIGNED` | `NOT NULL` | `PK`, `AUTO_INCREMENT` | — | Identitas unik akun pengguna (dipetakan ke `User.id` di Prisma) |
| `username` | `VARCHAR(50)` | `NOT NULL` | `UNIQUE` (`users_username_unique`) | — | Identifier login utama pengguna |
| `display_username` | `VARCHAR(50)` | `NULL` | — | `NULL` | Kolom pendamping plugin `username()` Better Auth |
| `name` | `VARCHAR(100)` | `NULL` | — | `NULL` | Nama tampilan internal Better Auth |
| `email` | `VARCHAR(191)` | `NULL` | `UNIQUE` (`users_email_unique`) | `NULL` | Email sintetis internal `${username}@users.internal` (bukan identifier login) |
| `email_verified` | `TINYINT(1)` | `NOT NULL` | — | `0` | Flag internal Better Auth |
| `password` | `VARCHAR(255)` | `NOT NULL` | — | — | Hash bcrypt password (`$2b$12$` / `$2y$12$`) |
| `role` | `ENUM('mahasiswa','guru_dosen','admin')` | `NOT NULL` | — | — | Peran otorisasi tingkat aplikasi |
| `is_active` | `TINYINT(1)` | `NOT NULL` | — | `1` | Status aktif login (`0` menolak sesi baru & mencabut akses sesi aktif) |
| `must_change_password` | `TINYINT(1)` | `NOT NULL` | — | `0` | Flag wajib rotasi password sementara pada login pertama |
| `temporary_password_expires_at` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Batas kedaluwarsa 72 jam untuk temporary password |
| `created_at` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Waktu pembuatan baris (UTC) |
| `updated_at` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Waktu pembaruan terakhir (UTC) |

### 11.2 Tabel `auth_sessions` (Sesi Stateful Better Auth)
| Kolom | Tipe Data Fisik | Null? | Key / Constraint | Default | Deskripsi |
|---|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | `NOT NULL` | `PK`, `AUTO_INCREMENT` | — | ID unik sesi server |
| `user_id` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `users.id_user` (`CASCADE`), `INDEX` | — | Pemilik sesi |
| `token` | `VARCHAR(191)` | `NOT NULL` | `UNIQUE` (`auth_sessions_token_unique`) | — | Token sesi acak untuk cookie `HttpOnly` |
| `expires_at` | `DATETIME(3)` | `NOT NULL` | — | — | Waktu kedaluwarsa sesi (`+7200s`) |
| `ip_address` | `VARCHAR(45)` | `NULL` | — | `NULL` | Alamat IP klien (IPv4/IPv6) |
| `user_agent` | `TEXT` | `NULL` | — | `NULL` | Informasi peramban/klien |
| `created_at` | `DATETIME(3)` | `NOT NULL` | — | `CURRENT_TIMESTAMP(3)` | Waktu sesi diterbitkan |
| `updated_at` | `DATETIME(3)` | `NOT NULL` | — | `CURRENT_TIMESTAMP(3)` | Waktu perpanjangan *sliding session* |

### 11.3 Tabel `auth_accounts` (Kredensial Provider Better Auth)
| Kolom | Tipe Data Fisik | Null? | Key / Constraint | Default | Deskripsi |
|---|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | `NOT NULL` | `PK`, `AUTO_INCREMENT` | — | ID unik baris kredensial |
| `user_id` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `users.id_user` (`CASCADE`), `INDEX` | — | Relasi ke akun pengguna |
| `account_id` | `VARCHAR(191)` | `NOT NULL` | `UNIQUE(provider_id, account_id)` | — | ID akun pada provider (`id_user` string) |
| `provider_id` | `VARCHAR(64)` | `NOT NULL` | `UNIQUE(provider_id, account_id)` | — | Jenis provider (`'credential'`) |
| `password` | `VARCHAR(255)` | `NULL` | — | `NULL` | Hash bcrypt kredensial (`$2b$12$` / `$2y$12$`) |
| `access_token` / `refresh_token` / `id_token` / `scope` | `TEXT` | `NULL` | — | `NULL` | Kolom standar skema OAuth Better Auth |
| `access_token_expires_at` / `refresh_token_expires_at` | `DATETIME(3)` | `NULL` | — | `NULL` | Masa berlaku token eksternal (opsional) |
| `created_at` / `updated_at` | `DATETIME(3)` | `NOT NULL` | — | `CURRENT_TIMESTAMP(3)` | Timestamp audit kredensial |

### 11.4 Tabel `auth_verifications` (Token Verifikasi Better Auth)
| Kolom | Tipe Data Fisik | Null? | Key / Constraint | Default | Deskripsi |
|---|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | `NOT NULL` | `PK`, `AUTO_INCREMENT` | — | ID unik verifikasi |
| `identifier` | `VARCHAR(191)` | `NOT NULL` | `INDEX` (`auth_verifications_identifier_index`) | — | Kunci target verifikasi |
| `value` | `TEXT` | `NOT NULL` | — | — | Payload token verifikasi |
| `expires_at` | `DATETIME(3)` | `NOT NULL` | — | — | Batas waktu berlaku token |
| `created_at` / `updated_at` | `DATETIME(3)` | `NOT NULL` | — | `CURRENT_TIMESTAMP(3)` | Timestamp pembuatan/pembaruan |

### 11.5 Tabel `mahasiswa` (Profil Akademik Mahasiswa)
| Kolom | Tipe Data Fisik | Null? | Key / Constraint | Default | Deskripsi |
|---|---|---|---|---|---|
| `id_mahasiswa` | `BIGINT UNSIGNED` | `NOT NULL` | `PK`, `AUTO_INCREMENT` | — | Identitas unik profil mahasiswa |
| `id_user` | `BIGINT UNSIGNED` | `NOT NULL` | `UNIQUE`, `FK` → `users.id_user` (`RESTRICT`) | — | Relasi `1:1` ke akun login |
| `npm` | `VARCHAR(20)` | `NOT NULL` | `UNIQUE` (`mahasiswa_npm_unique`) | — | Nomor Pokok Mahasiswa (*immutable* di MVP) |
| `nama_lengkap` | `VARCHAR(100)` | `NOT NULL` | — | — | Nama lengkap mahasiswa |
| `is_archived` | `TINYINT(1)` | `NOT NULL` | — | `0` | Status *soft-archive* profil mahasiswa |
| `tanggal_arsip` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Waktu pengarsipan oleh Admin |
| `created_at` / `updated_at` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Timestamp audit profil |

### 11.6 Tabel `guru_dosen` (Profil Akademik Guru / Dosen)
| Kolom | Tipe Data Fisik | Null? | Key / Constraint | Default | Deskripsi |
|---|---|---|---|---|---|
| `id_guru_dosen` | `BIGINT UNSIGNED` | `NOT NULL` | `PK`, `AUTO_INCREMENT` | — | Identitas unik profil dosen |
| `id_user` | `BIGINT UNSIGNED` | `NOT NULL` | `UNIQUE`, `FK` → `users.id_user` (`RESTRICT`) | — | Relasi `1:1` ke akun login |
| `nip_guru` | `VARCHAR(30)` | `NOT NULL` | `UNIQUE` (`guru_dosen_nip_guru_unique`) | — | Nomor Induk Pegawai/Dosen (*immutable* di MVP) |
| `nama_lengkap` | `VARCHAR(100)` | `NOT NULL` | — | — | Nama lengkap beserta gelar |
| `is_archived` | `TINYINT(1)` | `NOT NULL` | — | `0` | Status *soft-archive* (hanya boleh `1` bila tanpa MK aktif) |
| `tanggal_arsip` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Waktu pengarsipan oleh Admin |
| `created_at` / `updated_at` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Timestamp audit profil |

### 11.7 Tabel `mata_kuliah` (Master Mata Kuliah)
| Kolom | Tipe Data Fisik | Null? | Key / Constraint | Default | Deskripsi |
|---|---|---|---|---|---|
| `id_mata_kuliah` | `BIGINT UNSIGNED` | `NOT NULL` | `PK`, `AUTO_INCREMENT` | — | ID unik mata kuliah |
| `kode_mata_kuliah` | `VARCHAR(20)` | `NOT NULL` | `UNIQUE` (`mata_kuliah_kode_mata_kuliah_unique`) | — | Kode resmi mata kuliah (misal `IF302`) |
| `nama_mata_kuliah` | `VARCHAR(100)` | `NOT NULL` | — | — | Nama mata kuliah (dapat diperbarui Admin atau Dosen pengampu) |
| `guru_dosen_id` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `guru_dosen.id_guru_dosen` (`RESTRICT`), `INDEX(guru_dosen_id, is_archived)` | — | Dosen pengampu tunggal mata kuliah |
| `is_archived` | `TINYINT(1)` | `NOT NULL` | `INDEX(guru_dosen_id, is_archived)` | `0` | Status *soft-archive* mata kuliah |
| `tanggal_arsip` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Waktu pengarsipan mata kuliah |
| `row_version` | `INT UNSIGNED` | `NOT NULL` | — | `1` | Nomor versi *optimistic locking* (`409 Conflict` guard) |
| `created_at` / `updated_at` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Timestamp audit |

### 11.8 Tabel `mahasiswa_mata_kuliah` (Pivot `M:N` Enrollment KRS)
| Kolom | Tipe Data Fisik | Null? | Key / Constraint | Default | Deskripsi |
|---|---|---|---|---|---|
| `id_mahasiswa_mata_kuliah` | `BIGINT UNSIGNED` | `NOT NULL` | `PK`, `AUTO_INCREMENT` | — | ID unik baris enrollment |
| `id_mahasiswa` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `mahasiswa.id_mahasiswa` (`RESTRICT`), `INDEX(id_mahasiswa, status)` | — | Mahasiswa peserta mata kuliah |
| `id_mata_kuliah` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `mata_kuliah.id_mata_kuliah` (`RESTRICT`), `INDEX(id_mata_kuliah, status)` | — | Mata kuliah tujuan pendaftaran |
| `tahun_akademik` | `VARCHAR(9)` | `NOT NULL` | `UNIQUE(id_mahasiswa, id_mata_kuliah, tahun_akademik, semester)` | — | Tahun akademik format `YYYY/YYYY` |
| `semester` | `ENUM('Ganjil','Genap')` | `NOT NULL` | `UNIQUE` komposit periode | — | Periode semester akademik |
| `tanggal_daftar` | `DATE` | `NOT NULL` | — | — | Tanggal pendaftaran awal (dipertahankan saat reaktivasi) |
| `status` | `ENUM('Terdaftar','Ditolak','Dibatalkan','Selesai')` | `NOT NULL` | `INDEX` | `'Terdaftar'` | Status siklus KRS (hanya `Terdaftar` menerima tugas baru) |
| `created_at` / `updated_at` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Timestamp audit |

### 11.9 Tabel Referensi 3NF (`prioritas`, `status_tugas`, `status_belajar`)
| Tabel | Kolom PK (`BIGINT UNSIGNED`) | Kolom Nama (`UNIQUE NOT NULL`) | Nilai Referensi Terkunci (`prisma/seed.ts`) |
|---|---|---|---|
| `prioritas` | `id_prioritas` | `nama_prioritas VARCHAR(20)` | `Rendah`, `Sedang`, `Tinggi` |
| `status_tugas` | `id_status` | `nama_status VARCHAR(30)` | `Belum Dikerjakan`, `Sedang Dikerjakan`, `Selesai` |
| `status_belajar` | `id_status_belajar` | `nama_status VARCHAR(30)` | `Direncanakan`, `Sedang Berlangsung`, `Selesai` |

*(Ketiga tabel referensi juga memiliki kolom opsional `created_at` dan `updated_at` bertipe `TIMESTAMP(0)`).*

### 11.10 Tabel `tugas` (Definisi Tugas Personal & Tugas Akademik)
| Kolom | Tipe Data Fisik | Null? | Key / Constraint | Default | Deskripsi |
|---|---|---|---|---|---|
| `id_tugas` | `BIGINT UNSIGNED` | `NOT NULL` | `PK`, `AUTO_INCREMENT` | — | ID unik definisi tugas |
| `id_mata_kuliah` | `BIGINT UNSIGNED` | `NULL` | `FK` → `mata_kuliah.id_mata_kuliah` (`RESTRICT`), `INDEX` | `NULL` | Wajib untuk `academic`, opsional untuk `personal` |
| `id_prioritas` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `prioritas.id_prioritas` (`RESTRICT`), `INDEX` | — | Tingkat prioritas tugas |
| `id_status` | `BIGINT UNSIGNED` | `NULL` | `FK` → `status_tugas.id_status` (`RESTRICT`), `INDEX` | `NULL` | Status pengerjaan (wajib untuk `personal`, `NULL` untuk `academic`) |
| `id_user` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `users.id_user` (`RESTRICT`), `INDEX` | — | Akun pembuat baris tugas |
| `id_pembuat_guru_dosen` | `BIGINT UNSIGNED` | `NULL` | `FK` → `guru_dosen.id_guru_dosen` (`RESTRICT`), `INDEX` | `NULL` | Dosen pembuat (khusus `academic`) |
| `id_mahasiswa_pemilik` | `BIGINT UNSIGNED` | `NULL` | `FK` → `mahasiswa.id_mahasiswa` (`RESTRICT`), `INDEX` | `NULL` | Mahasiswa pemilik privat (khusus `personal`) |
| `task_type` | `ENUM('personal','academic')` | `NOT NULL` | `INDEX` komposit | — | Diskriminator jenis tugas |
| `judul_tugas` | `VARCHAR(150)` | `NOT NULL` | — | — | Judul ringkas tugas |
| `deskripsi` | `TEXT` | `NULL` | — | `NULL` | Instruksi atau catatan tugas |
| `deadline` | `DATETIME(0)` | `NOT NULL` | — | — | Tenggat waktu tugas (disimpan UTC, tampil `Asia/Jakarta`) |
| `is_closed` | `TINYINT(1)` | `NOT NULL` | `INDEX` komposit | `0` | Penanda penutupan distribusi & penguncian progres mahasiswa |
| `is_archived` | `TINYINT(1)` | `NOT NULL` | `INDEX` komposit | `0` | Penanda *soft-archive* tugas |
| `tanggal_arsip` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Waktu pengarsipan |
| `row_version` | `INT UNSIGNED` | `NOT NULL` | — | `1` | Versi *optimistic locking* |
| `created_at` / `updated_at` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Timestamp audit |

### 11.11 Tabel `tugas_akademik_progress` (Pivot `M:N` Progres Individual Mahasiswa)
| Kolom | Tipe Data Fisik | Null? | Key / Constraint | Default | Deskripsi |
|---|---|---|---|---|---|
| `id_progress` | `BIGINT UNSIGNED` | `NOT NULL` | `PK`, `AUTO_INCREMENT` | — | ID unik baris progres |
| `id_tugas` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `tugas.id_tugas` (`RESTRICT`), `UNIQUE(id_tugas, id_mahasiswa)`, `INDEX(id_tugas, id_status)` | — | Referensi definisi tugas akademik |
| `id_mahasiswa` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `mahasiswa.id_mahasiswa` (`RESTRICT`), `UNIQUE(id_tugas, id_mahasiswa)`, `INDEX(id_mahasiswa, id_status)` | — | Mahasiswa penerima tugas |
| `id_status` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `status_tugas.id_status` (`RESTRICT`), `INDEX` | — | Status penyelesaian mahasiswa saat ini |
| `id_user_diubah_oleh` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `users.id_user` (`RESTRICT`), `INDEX` | — | Aktor pengubah terakhir (Mahasiswa pemilik atau Dosen pengampu saat koreksi) |
| `tanggal_ubah` | `DATETIME(0)` | `NOT NULL` | — | — | Waktu perubahan status terakhir |
| `row_version` | `INT UNSIGNED` | `NOT NULL` | — | `1` | Versi *optimistic locking* anti-tabrakan update Mahasiswa vs Dosen |
| `created_at` / `updated_at` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Timestamp audit |

### 11.12 Tabel `aktivitas_belajar` (Jadwal & Catatan Belajar Privat Mahasiswa)
| Kolom | Tipe Data Fisik | Null? | Key / Constraint | Default | Deskripsi |
|---|---|---|---|---|---|
| `id_aktivitas` | `BIGINT UNSIGNED` | `NOT NULL` | `PK`, `AUTO_INCREMENT` | — | ID unik aktivitas belajar |
| `id_mahasiswa` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `mahasiswa.id_mahasiswa` (`RESTRICT`), `INDEX(id_mahasiswa, is_archived, waktu_mulai)` | — | Mahasiswa pemilik aktivitas (100% privat) |
| `id_mata_kuliah` | `BIGINT UNSIGNED` | `NULL` | `FK` → `mata_kuliah.id_mata_kuliah` (`RESTRICT`), `INDEX` | `NULL` | Konteks mata kuliah opsional |
| `id_status_belajar` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `status_belajar.id_status_belajar` (`RESTRICT`), `INDEX` | — | Status sesi belajar (`Direncanakan` memicu reminder H-60m) |
| `judul_aktivitas` | `VARCHAR(150)` | `NOT NULL` | — | — | Topik utama sesi belajar |
| `materi_belajar` | `TEXT` | `NULL` | — | `NULL` | Rincian materi / target bacaan |
| `waktu_mulai` | `DATETIME(0)` | `NOT NULL` | `INDEX` komposit | — | Jadwal mulai belajar (UTC) |
| `durasi_menit` | `SMALLINT UNSIGNED` | `NOT NULL` | — | — | Durasi belajar dalam menit (`> 0` tervalidasi Zod) |
| `tanggal_dibuat` | `DATE` | `NOT NULL` | — | — | Tanggal pencatatan rencana belajar |
| `is_archived` | `TINYINT(1)` | `NOT NULL` | `INDEX` komposit | `0` | Status *soft-archive* |
| `tanggal_arsip` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Waktu pengarsipan |
| `row_version` | `INT UNSIGNED` | `NOT NULL` | — | `1` | Versi *optimistic locking* |
| `created_at` / `updated_at` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Timestamp audit |

### 11.13 Tabel `notifikasi` (Inbox Notifikasi Terdeduplikasi)
| Kolom | Tipe Data Fisik | Null? | Key / Constraint | Default | Deskripsi |
|---|---|---|---|---|---|
| `id_notifikasi` | `BIGINT UNSIGNED` | `NOT NULL` | `PK`, `AUTO_INCREMENT` | — | ID unik notifikasi |
| `id_user` | `BIGINT UNSIGNED` | `NOT NULL` | `FK` → `users.id_user` (`RESTRICT`), `UNIQUE(id_user, dedup_key)`, `INDEX(id_user, is_read, tanggal_dibuat)` | — | Penerima notifikasi (hanya dapat dibaca pemiliknya) |
| `tipe` | `VARCHAR(50)` | `NOT NULL` | — | — | Kategori pemicu (`academic_task_assigned`, `academic_task_deadline`, `study_activity_reminder`) |
| `judul` | `VARCHAR(150)` | `NOT NULL` | — | — | Judul ringkas notifikasi |
| `pesan` | `TEXT` | `NOT NULL` | — | — | Isi pesan pengingat |
| `resource_type` | `VARCHAR(50)` | `NULL` | — | `NULL` | Jenis entitas terkait (`academic_task` / `study_activity`) |
| `resource_id` | `BIGINT UNSIGNED` | `NULL` | — | `NULL` | ID entitas terkait untuk navigasi cepat |
| `is_read` | `TINYINT(1)` | `NOT NULL` | `INDEX` komposit | `0` | Status baca notifikasi |
| `read_at` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Waktu ditandai telah dibaca |
| `dedup_key` | `VARCHAR(191)` | `NOT NULL` | `UNIQUE(id_user, dedup_key)` | — | Kunci idempoten pencegah duplikasi pengiriman BullMQ |
| `tanggal_dibuat` | `DATETIME(0)` | `NOT NULL` | `INDEX` (`notifikasi_retention_index`) | — | Timestamp pembuatan (dipakai worker cleanup retensi `> 90 hari`) |
| `created_at` / `updated_at` | `TIMESTAMP(0)` | `NULL` | — | `NULL` | Timestamp audit |

### 11.14 Katalog Indeks Optimasi Kueri (*Physical Indexing Summary*)

| Nama Indeks di MySQL 8.4 | Tabel | Kolom Terindeks | Tujuan Optimasi Performa |
|---|---|---|---|
| `mata_kuliah_guru_dosen_id_is_archived_index` | `mata_kuliah` | `(guru_dosen_id, is_archived)` | Mempercepat filter daftar MK aktif yang diampu dosen & guard arsip dosen |
| `mahasiswa_mata_kuliah_periode_unique` | `mahasiswa_mata_kuliah` | `UNIQUE (id_mahasiswa, id_mata_kuliah, tahun_akademik, semester)` | Menjamin keunikan KRS per periode & lookup instan reaktivasi |
| `mahasiswa_mata_kuliah_id_mata_kuliah_status_index` | `mahasiswa_mata_kuliah` | `(id_mata_kuliah, status)` | Mempercepat penarikan mahasiswa `Terdaftar` saat distribusi tugas akademik |
| `tugas_pemilik_archived_index` | `tugas` | `(id_mahasiswa_pemilik, task_type, is_archived)` | Mempercepat dashboard & daftar tugas pribadi mahasiswa |
| `tugas_pembuat_index` | `tugas` | `(id_pembuat_guru_dosen, task_type, is_closed, is_archived)` | Mempercepat dashboard & manajemen tugas dosen |
| `tugas_mata_kuliah_index` | `tugas` | `(id_mata_kuliah, task_type, is_closed, is_archived)` | Mempercepat distribusi susulan (*late enrollment*) & detail MK |
| `tugas_akademik_progress_unique` | `tugas_akademik_progress` | `UNIQUE (id_tugas, id_mahasiswa)` | Kunci utama idempotensi `createMany({ skipDuplicates: true })` |
| `tugas_akademik_progress_id_mahasiswa_id_status_index` | `tugas_akademik_progress` | `(id_mahasiswa, id_status)` | Mempercepat hitungan progres akademik belum selesai di dashboard & Sistem Pakar |
| `aktivitas_belajar_owner_index` | `aktivitas_belajar` | `(id_mahasiswa, is_archived, waktu_mulai)` | Mempercepat jadwal belajar mendatang & pemindaian pengingat H-60 menit |
| `notifikasi_inbox_index` | `notifikasi` | `(id_user, is_read, tanggal_dibuat)` | Mempercepat penghitungan *unread badge* & urutan inbox terbaru |
| `notifikasi_retention_index` | `notifikasi` | `(tanggal_dibuat)` | Mempercepat job harian BullMQ penghapusan notifikasi `> 90 hari` |
