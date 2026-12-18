# 15 — LEGACY SYSTEM AUDIT & MIGRATION MAPPING REPORT (PHASE 1A–1E)

| Metadata | Nilai |
|---|---|
| Document ID | DOC-15 |
| Version | 2.1.0 |
| Audit Date | 2026-11-27 (Validasi Lanjutan & Finalisasi: 2026-11-29) |
| Legacy Stack | Laravel 12 (PHP 8.2+), Blade, Bootstrap 5.3, MySQL 8.4, Vite 7 |
| Target Stack | Next.js `15.5.29` (App Router) + React `19.3.1` + TypeScript `5.9.3` Modular Monolith (Node.js `22 LTS`, Bootstrap `5.3.9`, Bootstrap Icons `1.13.2`), Prisma `7.10.1` (`@prisma/adapter-mariadb`) + MySQL `8.4 LTS`, Better Auth `1.7.29` (`bcryptjs 3.0.3`), Zod `4.6.7`, BullMQ `6.7.10` (`ioredis 6.1.0`) + Redis `8` + Linux Cron, Vitest `5.1.2`, Playwright `1.65.1` |

---

## Ringkasan Eksekutif

Dokumen ini mendokumentasikan hasil audit menyeluruh (**Phase 1A s.d. Phase 1E**) terhadap implementasi legacy **Laravel Full-Stack** dan seluruh 11 dokumen resmi proyek sebelum dilakukan penyelarasan dokumentasi (**Phase 1F**) dan migrasi kode ke **Full-stack Next.js + React + TypeScript**.

Audit dilakukan secara **read-only** terhadap seluruh kode sumber di `app/`, `routes/`, `database/`, `resources/`, `config/`, `tests/`, dan `docs/` tanpa mengubah atau menghapus data maupun kode aplikasi.

---

## Phase 1A — Legacy Repository Audit

### 1. Backend (Routes, Controllers, Middleware, Validation)
- **Routing (`routes/web.php`, `bootstrap/app.php`)**:
  - Total **56 named web routes** pada `routes/web.php` + 1 health endpoint `/up` di `bootstrap/app.php`. Tidak ada `routes/api.php`.
  - Pengelompokan route:
    - Guest (`middleware('guest')`): `/login` (`GET`, `POST`), `/register` (`GET`, `POST`).
    - Authenticated shared (`middleware('auth')`): `/logout` (`POST`), `/notifications` (`GET`), `/notifications/read-all` (`PATCH`), `/notifications/{notification}/read` (`PATCH`), `/account` (`GET`), `/account/password` (`GET`, `PUT`), `/account/appearance` (`GET`, `PATCH`).
    - Mahasiswa (`middleware('role:mahasiswa')`): `/mahasiswa/dashboard`, `/mahasiswa/courses*`, `/mahasiswa/tasks*`, `/mahasiswa/task-history`, `/mahasiswa/academic-tasks/*`, `/mahasiswa/study-activities*`, `/mahasiswa/study-history`.
    - Guru/Dosen (`middleware('role:guru_dosen')`): `/guru-dosen/dashboard`, `/guru-dosen/courses*`, `/guru-dosen/academic-tasks*`, `/guru-dosen/progress/{progress}`.
    - Admin (`middleware('role:admin')`): `/admin/dashboard`, `/admin/students*`, `/admin/courses*`, `/admin/academic-monitoring*`, `/admin/enrollments*`, `/admin/lecturers*`.
- **Controllers (`app/Http/Controllers/`, 18 file)**:
  - Shared/Auth: `Controller`, `DashboardController`, `AccountController`, `AppearanceController`, `NotificationController`, `Auth\LoginController`, `Auth\RegisteredUserController`.
  - Student (`Student\`): `CourseController`, `PersonalTaskController`, `AcademicTaskController`, `StudyActivityController`.
  - Lecturer (`Lecturer\`): `CourseController`, `AcademicTaskController`.
  - Admin (`Admin\`): `StudentAccountController`, `LecturerAccountController`, `CourseController`, `EnrollmentController`, `AcademicMonitoringController`.
- **Middleware (`app/Http/Middleware/`, 3 custom + framework middleware)**:
  - `EnsureAccountIsActive`: global `web` middleware yang memutus session (`Auth::logout()`, invalidate session, regenerate CSRF token) bila `is_active === false`.
  - `EnsurePasswordIsRotated`: global `web` middleware yang memeriksa `must_change_password` dan `temporary_password_expires_at` (TTL 72 jam); memblokir seluruh route kecuali `account.password.*` dan `logout`.
  - `EnsureUserHasRole` (alias `role`): memeriksa `User::hasRole(...)`, mengembalikan HTTP `403` bila tidak sesuai.
  - Tambahan di `bootstrap/app.php` & `AppServiceProvider.php`: pengecualian enkripsi cookie `theme`, konfigurasi `TrustProxies` dari `TRUSTED_PROXIES`, dan `RedirectIfAuthenticated` berbasis role/password rotation.
- **Validation (`app/Http/Requests/`, 20 Form Request classes)**:
  - `Auth`: `LoginRequest` (sekaligus rate-limiting 5 percobaan/menit per `username|ip`), `RegisterRequest`.
  - `Account`: `UpdatePasswordRequest`.
  - `Student`: `StorePersonalTaskRequest`, `UpdatePersonalTaskRequest`, `UpdateAcademicProgressRequest`, `StoreStudyActivityRequest`, `UpdateStudyActivityRequest`.
  - `Lecturer`: `UpdateAssignedCourseRequest`, `StoreAcademicTaskRequest`, `UpdateAcademicTaskRequest`, `CorrectAcademicProgressRequest`.
  - `Admin`: `StoreCourseRequest`, `UpdateCourseRequest`, `StoreEnrollmentRequest`, `UpdateEnrollmentStatusRequest`, `StoreLecturerRequest`, `UpdateLecturerNameRequest`, `UpdateStudentNameRequest`, `UpdateStudentStatusRequest`.

### 2. Business Logic (Services, Enums, Helpers)
- **Services (`app/Services/`, 10 service classes)**:
  1. `RegistrationService`: transaksi pembuatan `User` (`mahasiswa`) + profil `Mahasiswa`.
  2. `LecturerAccountService`: transaksi pembuatan `User` (`guru_dosen`) + `GuruDosen` + generate temporary password 72 jam.
  3. `TemporaryPasswordService`: generator password acak 12 karakter, `TTL_HOURS = 72`, `issueFor()`, `hasExpired()`.
  4. `AccountArchiveService`: arsip & restore `Mahasiswa` dan `GuruDosen` dalam transaksi dengan `lockForUpdate()`, menjaga agar dosen dengan mata kuliah `is_archived = false` tidak bisa diarsipkan.
  5. `CourseService`: update mata kuliah dengan `lockForUpdate()` dan guard `row_version`.
  6. `EnrollmentService`: pendaftaran/reaktivasi enrollment periode sama (`tanggal_daftar` dipertahankan sesuai REC-05, status `Ditolak` ditolak pada reaktivasi), transisi status (`EnrollmentStatus::canTransitionTo`), dan pemanggilan distribusi tugas susulan.
  7. `PersonalTaskService`: CRUD & soft archive tugas personal dengan guard `row_version`.
  8. `AcademicTaskService`: pembuatan tugas akademik (default prioritas `Sedang`), distribusi progres idempotent (`insertOrIgnore`), `distributeForEnrollment()`, `close()`, dan `updateProgress()` dengan guard `row_version` serta lock pasca-close/arsip.
  9. `StudyActivityService`: CRUD & soft archive aktivitas belajar dengan guard `row_version`.
  10. `NotificationService`: pembuatan notifikasi in-app (`academic_task_assigned`, `academic_task_deadline`, `study_activity_reminder`) dengan dedup `(id_user, dedup_key)`, timezone `Asia/Jakarta` untuk tampilan, dan `cleanup(90)`.
- **Enums & Support**:
  - `app/Enums/`: `Role`, `EnrollmentStatus`, `Semester`, `TaskType`, `NotificationType`.
  - `app/Support/RoleHome.php`: pemetaan `Role` ke nama route dashboard.
  - Catatan: Tidak ada folder `app/Actions/` di codebase meskipun sempat disebut di dokumen arsitektur lama.

### 3. Database ORM Layer
- **Models (`app/Models/`, 12 model)**: `User`, `Mahasiswa`, `GuruDosen`, `MataKuliah`, `Enrollment`, `Tugas`, `ProgresTugasAkademik`, `AktivitasBelajar`, `Notifikasi`, `Prioritas`, `StatusTugas`, `StatusBelajar`. Seluruh model menonaktifkan konvensi `id` bawaan Laravel dengan mendefinisikan `$primaryKey = 'id_...'` (REC-03).
- **Migrations, Factories, Seeders**: 14 file migrasi di `database/migrations/`, 7 factory di `database/factories/`, dan 3 seeder (`DatabaseSeeder`, `ReferenceDataSeeder`, `DemoDataSeeder`).

### 4. Authentication
- Login menggunakan `username` + `password` (bcrypt) melalui Laravel Session Guard dengan driver `database` (`sessions` table).
- `LoginController` melakukan `$request->session()->regenerate()` saat login dan `invalidate()` + `regenerateToken()` saat logout.
- Proteksi rate-limiting login 5 percobaan per menit per `username|ip`.
- Siklus hidup temporary password 72 jam wajib ganti diterapkan pada login dan setiap request web melalui `EnsurePasswordIsRotated`.

### 5. Authorization
- Otorisasi dua lapis:
  1. Middleware role (`role:mahasiswa|guru_dosen|admin`) pada grup route → HTTP `403`.
  2. **9 Policy classes (`app/Policies/`)**: `TugasPolicy`, `ProgresTugasAkademikPolicy`, `MataKuliahPolicy`, `EnrollmentPolicy`, `MahasiswaPolicy`, `GuruDosenPolicy`, `AktivitasBelajarPolicy`, `NotifikasiPolicy`, `UserPolicy` ditambah scoping query di controller.
- Kebijakan disclosure (REC-12): controller/route model binding mengembalikan `404` untuk resource milik pengguna lain, dan `403` untuk pelanggaran role.

### 6. Background Jobs & Scheduler
- **Queue**: `.env.example` dan `.env` menetapkan `QUEUE_CONNECTION=database` (tabel `jobs`, `job_batches`, `failed_jobs` ada), namun **tidak ada class Job asinkron (`app/Jobs/`)**. Distribusi progres dan pembuatan notifikasi berjalan sinkron dalam transaksi atau via command terjadwal.
- **Scheduler (`routes/console.php` & `app/Console/Commands/`)**:
  - `app:create-admin` (`CreateAdminAccount`): membuat akun Admin awal melalui CLI.
  - `notifications:dispatch` (`DispatchNotifications`): dijadwalkan setiap 15 menit (`withoutOverlapping()`).
  - `notifications:cleanup` (`CleanupNotifications`): dijadwalkan harian pukul `02:00` WIB (`Asia/Jakarta`, `withoutOverlapping()`).

### 7. Frontend, Configuration, & Integrations
- **Frontend**: 48 file Blade (`.blade.php`), Bootstrap `^5.3.9`, Bootstrap Icons `^1.13.2`, CSS modular (`app.css`, `tokens.css`, `layout.css`, `components.css`), JS minimal (`app.js` untuk toggle tema `data-theme` + cookie `theme`, `bootstrap.js` dengan Axios), dibundel menggunakan Vite `^7.0.7` (`laravel-vite-plugin`).
- **Configuration**: `composer.json` (PHP `^8.2`, `laravel/framework: ^12.0`), `package.json`, `vite.config.js`, `phpunit.xml` (default SQLite `:memory:` untuk suite testing), `.env` / `.env.example`.
- **Integrations**: Tidak ada integrasi eksternal pihak ketiga (email/FCM/OAuth/SIAKAD). Hanya konfigurasi reverse-proxy `TRUSTED_PROXIES` untuk tunnel `ngrok` atau Nginx.

---

## Phase 1B — Legacy Database Audit

### 1. Status Pemeriksaan Database Langsung
- Pemeriksaan langsung (read-only) telah dijalankan terhadap server **MySQL `8.4.13`** aktif pada container `db-akademik-mysql` (`127.0.0.1:3308`, database `db_manajemen_akademik`) tanpa mengubah atau menghapus data apa pun.
- Seluruh **19 tabel** (`InnoDB`, `utf8mb4_unicode_ci`: 12 tabel domain + 6 tabel infrastruktur Laravel + `migrations`), seluruh **14 file migrasi** (`batch = 1`), **19 foreign key constraint** (`DELETE_RULE = RESTRICT`, `UPDATE_RULE = NO ACTION`), seluruh composite unique constraints, dan jumlah baris data aktual telah diverifikasi langsung melalui query SQL.

### 2. Inventaris Tabel, Kolom, PK/FK, Index, dan Unique Constraints

| No | Tabel | Primary Key | Foreign Keys (`RESTRICT ON DELETE`) | Unique Constraints & Indexes |
|---|---|---|---|---|
| 1 | `users` | `id_user` (`BIGINT UNSIGNED`) | — | Unique: `username` (`VARCHAR(50)`) |
| 2 | `mahasiswa` | `id_mahasiswa` (`BIGINT UNSIGNED`) | `id_user` → `users.id_user` | Unique: `id_user`, `npm` (`VARCHAR(20)`) |
| 3 | `guru_dosen` | `id_guru_dosen` (`BIGINT UNSIGNED`) | `id_user` → `users.id_user` | Unique: `id_user`, `nip_guru` (`VARCHAR(30)`) |
| 4 | `mata_kuliah` | `id_mata_kuliah` (`BIGINT UNSIGNED`) | `guru_dosen_id` → `guru_dosen.id_guru_dosen` | Unique: `kode_mata_kuliah` (`VARCHAR(20)`); Index: `(guru_dosen_id, is_archived)` |
| 5 | `mahasiswa_mata_kuliah` | `id_mahasiswa_mata_kuliah` (`BIGINT UNSIGNED`) | `id_mahasiswa` → `mahasiswa`, `id_mata_kuliah` → `mata_kuliah` | Unique: `(id_mahasiswa, id_mata_kuliah, tahun_akademik, semester)`; Index: `(id_mahasiswa, status)`, `(id_mata_kuliah, status)` |
| 6 | `prioritas` | `id_prioritas` (`BIGINT UNSIGNED`) | — | Unique: `nama_prioritas` (`VARCHAR(20)`) |
| 7 | `status_tugas` | `id_status` (`BIGINT UNSIGNED`) | — | Unique: `nama_status` (`VARCHAR(30)`) |
| 8 | `status_belajar` | `id_status_belajar` (`BIGINT UNSIGNED`) | — | Unique: `nama_status` (`VARCHAR(30)`) |
| 9 | `tugas` | `id_tugas` (`BIGINT UNSIGNED`) | `id_mata_kuliah`, `id_prioritas`, `id_status`, `id_user`, `id_pembuat_guru_dosen`, `id_mahasiswa_pemilik` | Index: `(id_mahasiswa_pemilik, task_type, is_archived)`, `(id_pembuat_guru_dosen, task_type, is_closed, is_archived)`, `(id_mata_kuliah, task_type, is_closed, is_archived)` |
| 10 | `aktivitas_belajar` | `id_aktivitas` (`BIGINT UNSIGNED`) | `id_mata_kuliah`, `id_status_belajar`, `id_mahasiswa` | Index: `(id_mahasiswa, is_archived, waktu_mulai)` |
| 11 | `tugas_akademik_progress` | `id_progress` (`BIGINT UNSIGNED`) | `id_tugas`, `id_mahasiswa`, `id_status`, `id_user_diubah_oleh` | Unique: `(id_tugas, id_mahasiswa)`; Index: `(id_mahasiswa, id_status)`, `(id_tugas, id_status)` |
| 12 | `notifikasi` | `id_notifikasi` (`BIGINT UNSIGNED`) | `id_user` → `users.id_user` | Unique: `(id_user, dedup_key)`; Index: `(id_user, is_read, tanggal_dibuat)`, `(tanggal_dibuat)` |
| 13–18 | Tabel Infrastruktur Laravel | `sessions` (`id`), `cache` (`key`), `cache_locks` (`key`), `jobs` (`id`), `job_batches` (`id`), `failed_jobs` (`id`) | — | **Obsolete pada target Next.js + Redis/BullMQ** |

### 3. Temuan Integritas Data & Riwayat Migrasi (Terverifikasi Query Langsung MySQL 8.4.13)
1. **Bug Integritas pada Data Live & `DemoDataSeeder.php` (Terbukti pada Query `SELECT`):**
   - Query `SELECT id_tugas, task_type, id_user, id_pembuat_guru_dosen, id_mahasiswa_pemilik, id_status, judul_tugas FROM tugas;` pada database live MySQL 8.4.13 membuktikan bahwa baris `id_tugas = 1` (`Laporan Praktikum Pemrograman Web`) dan `id_tugas = 2` (`Tugas Mingguan 1`) yang bertipe `academic` terisi **`id_user = 2` (user mahasiswa), `id_mahasiswa_pemilik = 1`, dan `id_status = 2 / 3`** (dari total 7 baris `tugas`: 2 academic + 5 personal termasuk 3 demo screenshot berarsip). Hal ini melanggar aturan `06_DATABASE_DESIGN.md` §4.6 (tugas akademik seharusnya `id_mahasiswa_pemilik = NULL`, `id_status = NULL`, dan `id_user` milik dosen pembuat).
   - Query `SELECT id_notifikasi, id_user, tipe, dedup_key, is_read FROM notifikasi;` membuktikan 2 baris notifikasi live memakai `dedup_key = 'tugas_baru:1'` dan `'deadline:1'`, tidak konsisten dengan standar `NotificationService` (`academic_task_assigned:{id_tugas}:{id_mahasiswa}` dan `academic_task_deadline:{id_tugas}:{id_mahasiswa}:{date}`).
   - **Tindakan pada migrasi**: Bersihkan data anomali tersebut saat cutover dan perbaiki `prisma/seed.ts` agar sesuai kontrak skema.
2. **Verifikasi Data Akun, Hash, & FK Aktual (`information_schema` MySQL 8.4.13):**
   - Data akun live (`users`): 3 baris (`1: dosen1 [guru_dosen]`, `2: mhs1 [mahasiswa]`, `3: admin [admin]`), seluruhnya memakai prefix hash bcrypt PHP **`$2y$12$`**.
   - Jumlah baris tabel domain lainnya: `mahasiswa` (1), `guru_dosen` (1), `mata_kuliah` (1), `mahasiswa_mata_kuliah` (1), `tugas_akademik_progress` (2), `aktivitas_belajar` (1), `prioritas` (3), `status_tugas` (3), `status_belajar` (3); tabel `sessions` legacy berisi 46 baris.
   - Seluruh **19 constraint FK** (`referential_constraints`) di `db_manajemen_akademik` terverifikasi memiliki `DELETE_RULE = RESTRICT` dan `UPDATE_RULE = NO ACTION`.
   - Seluruh PK/FK bertipe `bigint unsigned`, `row_version` bertipe `int unsigned DEFAULT 1`, `durasi_menit` bertipe `smallint unsigned`, dan boolean bertipe `tinyint(1)` (tanpa display width integer di MySQL 8.4).
   - Seluruh tabel memakai `utf8mb4_unicode_ci`, sedangkan `@@collation_server` MySQL 8.4 adalah `utf8mb4_0900_ai_ci` (wajib diseragamkan saat membuat tabel baru `auth_sessions` & `auth_accounts`).
3. **Tidak ada DB-level `CHECK` constraint**: Aturan `durasi_menit > 0` pada `aktivitas_belajar` dan pemisahan kolom `personal` vs `academic` pada `tugas` hanya divalidasi di aplikasi. Validasi Zod + guard service wajib dipertahankan (dan CHECK constraint dapat dievaluasi pada DDL MySQL 8.4).
4. **Migrasi `row_version`**: Kolom `row_version` (`int unsigned DEFAULT 1`) terverifikasi aktif pada `tugas`, `aktivitas_belajar`, `mata_kuliah`, dan `tugas_akademik_progress`.

### 4. Struktur Autentikasi & Notifikasi
- **Autentikasi (`users`)**: `id_user`, `username` (unik, max 50), `password` (bcrypt hash), `role` (`enum('mahasiswa','guru_dosen','admin')`), `is_active` (`boolean`), `must_change_password` (`boolean`), `temporary_password_expires_at` (`timestamp nullable`).
- **Notifikasi (`notifikasi`)**: `id_notifikasi`, `id_user`, `tipe` (`VARCHAR(50)`), `judul` (`VARCHAR(150)`), `pesan` (`TEXT`), `resource_type` (`VARCHAR(50)` nullable), `resource_id` (`BIGINT UNSIGNED` nullable), `is_read` (`boolean`), `read_at` (`timestamp` nullable), `dedup_key` (`VARCHAR(191)`), `tanggal_dibuat` (`datetime`).

### 5. Risiko & Kompatibilitas Prisma (MySQL → `schema.prisma`)
1. **`BIGINT UNSIGNED` vs JSON Serialization**: Prisma memetakan `BIGINT UNSIGNED` menjadi JavaScript `BigInt`. `JSON.stringify()` di Next.js Route Handlers akan melempar `TypeError: Do not know how to serialize a BigInt` jika tidak dikonversi ke `string` atau `number` pada layer DTO/response serializer.
2. **Nama Primary Key Non-Standar (`id_*`)**: Semua PK wajib memakai `@id @default(autoincrement())` dengan tipe `@db.UnsignedBigInt`.
3. **Disambiguasi Relasi Ganda**: Tabel `tugas` memiliki 3 relasi ke aktor (`users`, `guru_dosen`, `mahasiswa`), dan `users` memiliki relasi sebagai pembuat `tugas`, penerima `notifikasi`, serta `id_user_diubah_oleh` pada `tugas_akademik_progress`. Semua wajib diberi nama `@relation("...")` eksplisit di Prisma.
4. **Optimistic Locking Manual**: Prisma belum memiliki built-in `row_version` otomatis untuk multi-field increment; harus diimplementasikan eksplisit via `updateMany({ where: { id_..., row_version }, data: { ..., row_version: { increment: 1 } } })` + pengecekan `count === 1` di dalam `prisma.$transaction()`.
5. **Penggantian Tabel Infrastruktur Laravel**: Tabel `sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, dan `migrations` digantikan oleh manajemen sesi Next.js, Redis + BullMQ, dan `_prisma_migrations`.

---

## Phase 1C — Legacy UI Inventory & Migration Mapping

### 1. Inventaris Layout, Partials, & Komponen Reusable (8 file Blade)

| File Blade Legacy | Fungsi | Target Komponen React / Next.js |
|---|---|---|
| `layouts/app.blade.php` | Shell authenticated (desktop sidebar + mobile offcanvas + header + alert + footer) | `src/app/(authenticated)/layout.tsx` + `AppShell.tsx` |
| `layouts/guest.blade.php` | Layout halaman publik + tombol toggle tema | `src/app/(auth)/layout.tsx` + `GuestLayout.tsx` |
| `layouts/partials/header.blade.php` | Judul halaman, breadcrumb, tombol offcanvas, theme toggle, badge notif, user menu | `src/components/layout/Header.tsx`, `NotificationBell.tsx`, `UserMenu.tsx` |
| `layouts/partials/sidebar-nav.blade.php` | Navigasi dinamis per role + menu akun + logout | `src/components/layout/SidebarNav.tsx`, `MobileNavOffcanvas.tsx` |
| `layouts/partials/footer.blade.php` | Footer shell | `src/components/layout/Footer.tsx` |
| `layouts/partials/temporary-password-alert.blade.php` | Banner peringatan wajib ganti password sementara | `src/components/feedback/TemporaryPasswordAlert.tsx` |
| `layouts/partials/validation-errors.blade.php` | Ringkasan error validasi dengan anchor fokus | `src/components/forms/ErrorSummary.tsx` |
| `components/confirm-modal.blade.php` | Modal konfirmasi (arsip, tutup tugas, dll.) | `src/components/overlays/ConfirmModal.tsx` |

### 2. Pemetaan Halaman Berdasarkan Role (40 file view halaman/form)

| Area / Role | File Blade Legacy | Route Legacy | Target Next.js App Router (`src/app/...`) | Komponen Utama React |
|---|---|---|---|---|
| **Guest** | `pages/auth/login.blade.php` | `/login` | `(auth)/login/page.tsx` | `LoginForm` (Client) |
| **Guest** | `pages/auth/register.blade.php` | `/register` | `(auth)/register/page.tsx` | `RegisterForm` (Client) |
| **Shared** | `pages/dashboard.blade.php` | `/*/dashboard` | `mahasiswa/dashboard/page.tsx`, `guru-dosen/dashboard/page.tsx`, `admin/dashboard/page.tsx` | `DashboardSummaryCards`, `RecentTaskList` |
| **Shared** | `pages/account/show.blade.php` | `/account` | `(authenticated)/account/page.tsx` | `AccountProfileCard` |
| **Shared** | `pages/account/password.blade.php` | `/account/password` | `(authenticated)/account/password/page.tsx` | `ChangePasswordForm` (Client) |
| **Shared** | `pages/account/appearance.blade.php` | `/account/appearance` | `(authenticated)/account/appearance/page.tsx` | `AppearanceForm` (Client) |
| **Shared** | `pages/notifications/index.blade.php` | `/notifications` | `(authenticated)/notifications/page.tsx` | `NotificationInbox`, `MarkReadButton` |
| **Mahasiswa** | `pages/mahasiswa/courses/{index,show}` | `/mahasiswa/courses*` | `mahasiswa/courses/page.tsx`, `mahasiswa/courses/[id]/page.tsx` | `CourseCardGrid`, `EnrolledCourseDetail` |
| **Mahasiswa** | `pages/mahasiswa/tasks/{index,create,edit,show,history,form}` | `/mahasiswa/tasks*`, `/mahasiswa/task-history` | `mahasiswa/tasks/page.tsx`, `create/page.tsx`, `[id]/page.tsx`, `[id]/edit/page.tsx`, `mahasiswa/task-history/page.tsx` | `UnifiedTaskList`, `PersonalTaskForm` (`row_version`), `ConfirmModal` |
| **Mahasiswa** | `pages/mahasiswa/academic/show.blade.php` | `/mahasiswa/academic-tasks/{task}` | `mahasiswa/academic-tasks/[id]/page.tsx` | `AcademicTaskReadOnlyView`, `StudentProgressForm` (`row_version`) |
| **Mahasiswa** | `pages/mahasiswa/study/{index,create,edit,show,history,form}` | `/mahasiswa/study-activities*`, `/mahasiswa/study-history` | `mahasiswa/study-activities/page.tsx`, `create/page.tsx`, `[id]/page.tsx`, `[id]/edit/page.tsx`, `mahasiswa/study-history/page.tsx` | `StudyActivityList`, `StudyActivityForm` (`row_version`), `ConfirmModal` |
| **Guru/Dosen** | `pages/lecturer/courses/{index,show,progress}` | `/guru-dosen/courses*` | `guru-dosen/courses/page.tsx`, `[id]/page.tsx`, `[id]/progress/page.tsx` | `LecturerCourseList`, `LecturerCourseForm` (`row_version`), `CourseProgressTable` |
| **Guru/Dosen** | `pages/lecturer/academic-tasks/{index,create,edit,show,progress,_form}` | `/guru-dosen/academic-tasks*` | `guru-dosen/academic-tasks/page.tsx`, `create/page.tsx`, `[id]/page.tsx`, `[id]/edit/page.tsx`, `[id]/progress/page.tsx` | `AcademicTaskForm` (`row_version`), `CloseTaskModal`, `TaskProgressCorrectionTable` |
| **Admin** | `pages/admin/students/{index,show}` | `/admin/students*` | `admin/students/page.tsx`, `admin/students/[id]/page.tsx` | `StudentDirectoryTable`, `StudentAccountManager`, `TempPasswordModal`, `ArchiveRestoreModal` |
| **Admin** | `pages/admin/lecturers/{index,show}` | `/admin/lecturers*` | `admin/lecturers/page.tsx`, `admin/lecturers/[id]/page.tsx` | `LecturerDirectoryTable`, `CreateLecturerForm`, `LecturerAccountManager`, `ArchiveRestoreModal` |
| **Admin** | `pages/admin/courses/{index,edit}` | `/admin/courses*` | `admin/courses/page.tsx`, `admin/courses/[id]/edit/page.tsx` | `AdminCourseTable`, `CourseForm` (`row_version`), `ConfirmModal` |
| **Admin** | `pages/admin/enrollments/index.blade.php` | `/admin/enrollments` | `admin/enrollments/page.tsx` | `EnrollmentForm`, `EnrollmentTable`, `StatusActionButtons` |
| **Admin** | `pages/admin/academic-monitoring/{index,show}` | `/admin/academic-monitoring*` | `admin/academic-monitoring/page.tsx`, `tasks/[id]/page.tsx` | `ReadOnlyMonitoringTable`, `ReadOnlyProgressDetail` |

### 3. CSS, Design Tokens, Interaksi JS, Kalender, dan Perilaku Responsif
- **CSS & Design Tokens**: `resources/css/tokens.css`, `layout.css`, `components.css`, `app.css` sudah terstruktur dengan CSS custom properties (`--app-bg`, `--surface`, `--surface-muted`, `--text-primary`, `--text-secondary`, `--border`, `--primary`, `--success`, `--warning`, `--danger`, `--info`) untuk mode `light` dan `dark`, plus utilitas aksesibilitas (`skip-link`, `:focus-visible`, `prefers-reduced-motion`). Seluruh token dapat langsung dipindahkan ke `src/styles/` pada Next.js.
- **Interaksi JavaScript**: Saat ini `resources/js/app.js` hanya menangani toggle tema (`data-theme` + cookie `theme`) dan `bootstrap.js` mendaftarkan Axios; modal konfirmasi, dropdown, dan offcanvas masih mengandalkan `data-bs-toggle` dari Bootstrap JS. Pada React/Next.js, interaksi modal/offcanvas/dropdown/form submission wajib dikelola lewat state React yang aksesibel (`useState`, focus trap, Escape key) agar tidak terjadi benturan DOM dengan React hydration.
- **Kalender**: Fitur kalender aktivitas belajar berstatus *opsional* di `03_UI_UX_SPECIFICATION.md` dan **belum diimplementasikan** pada Blade legacy (hanya tampilan daftar dan riwayat).
- **Perilaku Responsif**: Breakpoint Bootstrap 5.3 (`lg` 992px untuk transisi sidebar tetap → offcanvas), `.table-responsive` untuk tabel lebar, dan tata letak filter mobile-friendly dipertahankan pada komponen React.

---

## Phase 1D — Legacy Testing Audit & Test Migration Matrix

### 1. Inventaris Pengujian Legacy
- **PHPUnit (`tests/Feature/` & `tests/Unit/`, total 18 file, 135 metode `test_*`)**:
  - **Authentication (20 test)**: `LoginTest.php` (11), `RegistrationTest.php` (5), `AccountPasswordTest.php` (4).
  - **Authorization & Policy (12 test)**: `AuthorizationTest.php` (5), `PolicyAuthorizationTest.php` (7).
  - **Academic Tasks & Progress (20 test)**: `AcademicTaskTest.php` (20 — termasuk distribusi, idempotency, late enrollment, `row_version`, post-close lock, arsip, read-only admin monitoring).
  - **Student Personal & Study (16 test)**: `PersonalTaskTest.php` (9), `StudyActivityTest.php` (7).
  - **Admin Master Data & Enrollment (30 test)**: `CourseManagementTest.php` (12), `EnrollmentTest.php` (11), `LecturerAccountTest.php` (9 — mencakup arsip/restore), `StudentAccountTest.php` (10 — mencakup arsip/restore). *(Total aktual: 12+11+9+10 = 42 test Admin).*
  - **Notifications, Dashboard, Foundation, Appearance, Console (19 test)**: `NotificationTest.php` (9), `DashboardTest.php` (4), `FoundationTest.php` (5), `AppearanceTest.php` (4), `CreateAdminCommandTest.php` (3). *(Total Feature: 134 test; Unit `ExampleTest.php`: 1 test).*
- **Browser / E2E (`tests/e2e/`, 5 file)**: `capture-screenshots.mjs`, `devtools-cdp.mjs`, `explore-devtools.mjs`, `hold-session.mjs`, `capture-browser-chrome.sh` (skrip Playwright & CDP untuk pengambilan bukti screenshot ngrok serta audit aksesibilitas axe-core pada Phase 8).

### 2. Test Migration Matrix

| Area Uji | Sumber Legacy | Klasifikasi | Strategi Migrasi ke Next.js + TypeScript |
|---|---|---|---|
| **Business Rules & Invariants** | Skenario `AcademicTaskTest`, `EnrollmentTest`, `NotificationTest`, `PersonalTaskTest`, `StudyActivityTest`, `AccountArchiveService` | **Reusable** | Pertahankan seluruh matriks skenario (`T-AUTH-*`, `T-TASK-*`, `T-ACAD-*`, `T-STUDY-*`, `T-ENR-*`, `T-NOTIF-*`, `T-ARCH-*`) sebagai spesifikasi uji lintas lapisan. |
| **Feature / HTTP / Auth / RBAC Tests** | 17 file `tests/Feature/**` (134 test PHPUnit) | **Adaptable** | Tulis ulang dalam **Vitest** sebagai Integration/API tests terhadap Next.js Route Handlers (`/api/...`), Zod schemas, Service layer + Prisma MySQL test DB, serta Policy modules. |
| **E2E & Accessibility Flows** | Skenario Playwright & axe-core (`wcag2a`, `wcag2aa`) | **Reusable / Adaptable** | Jadikan suite `@playwright/test` resmi di `tests/e2e/*.spec.ts` dengan `@axe-core/playwright` terintegrasi di CI. |
| **Framework & One-Off Scripts** | `tests/Unit/ExampleTest.php`, `CreateAdminCommandTest`, `FoundationTest` (Blade assertion), `devtools-cdp.mjs`, `explore-devtools.mjs`, `hold-session.mjs`, `capture-browser-chrome.sh` | **Obsolete** | Hapus/arsipkan; bootstrap admin diuji melalui skrip CLI TypeScript/Prisma seed. |
| **Unit Tests Terisolasi** | (Tidak ada unit test domain pada legacy) | **Missing** | Buat unit test Vitest khusus untuk skema Zod, fungsi Policy murni, helper `dedup_key`, dan state transition guards. |
| **Queue & Scheduler Tests** | (Legacy menguji Artisan command sinkron) | **Missing** | Buat test integrasi BullMQ + Redis worker (retry, idempotency, dead-letter) serta Cron + BullMQ Job Scheduler. |
| **True Parallel Race Tests** | (Sebagian besar sequential di PHPUnit SQLite) | **Missing** | Tambahkan concurrent integration tests (`Promise.all`) terhadap MySQL 8.4 untuk `row_version` conflict (`409`), duplicate enrollment, dan distribusi tugas paralel. |
| **REST API Contract Tests** | (Legacy hanya menguji HTML redirect/view) | **Missing** | Tambahkan assertion status JSON (`200`, `201`, `401`, `403`, `404`, `409`, `422`) dan payload schema pada seluruh API Route Handler. |

---

## Phase 1E — Documentation Audit & Revision Matrix

Seluruh **11 dokumen resmi** di `docs/` telah diaudit terhadap target arsitektur **Full-stack Next.js + React + TypeScript Modular Monolith**:

| Dokumen | Versi Lama | Referensi Legacy yang Ditemukan | Fokus Revisi (Phase 1F) |
|---|---|---|---|
| `00_PROJECT_OVERVIEW.md` | 1.3.0 | Laravel Full-Stack, Blade, Session Auth, Policy/Gate, Laravel Scheduler, PHP 8.4 / Laravel 12, OCI VM PHP-FPM | Ganti baseline teknologi ke Next.js App Router, React, TypeScript, Prisma, Zod, Session Auth, BullMQ + Redis, Cron + BullMQ Job Scheduler, OCI VM Node.js + Redis; pertahankan 24 aturan bisnis & scope MVP. |
| `01_PRD.md` | 1.5.0 | Penyebutan "Laravel Blade", "Laravel session", "hashing Laravel", "Artisan/Seeder", "Laravel Scheduler", "one Laravel application" | **Tetap fokus produk** (tidak dijadikan dokumen teknis Next.js); netralkan penyebutan Laravel/Blade menjadi istilah produk web netral; pertahankan seluruh PRD goals, persona, matriks kewenangan, dan `PRD-TBD-*`. |
| `02_SRS.md` | 1.5.0 | Target "Laravel Blade Web Application", Nginx → Laravel, Laravel hashing, Policy/Gate, Laravel Scheduler | Selaraskan ke Next.js Modular Monolith, Zod validation (`SRS-AUTH-002`), Cookie Session Auth (`SRS-AUTH-004`), Policy modules (`SRS-AUTH-015`), Cron + BullMQ Job Scheduler (`SRS-NOTIF-004`). Pertahankan semua ID `SRS-*`. |
| `03_UI_UX_SPECIFICATION.md` | 1.2.0 | UI framework "Laravel Blade + Bootstrap" | Selaraskan ke Next.js App Router + React + TypeScript + Bootstrap 5.3, client/server form validation UX, dan App Router page mapping; pertahankan seluruh page ID (`PUB-01`–`AD-10`) dan user journeys. |
| `04_DESIGN_SYSTEM.md` | 1.3.0 | "Blade templates sebagai markup server-rendered", struktur `resources/css` & `resources/js`, asset pipeline Laravel | Selaraskan ke React + Next.js (`src/styles/`), SSR cookie `theme` pada Root Layout (`app/layout.tsx`) tanpa FOUC, pertahankan Bootstrap 5.3 + Bootstrap Icons + token warna Light/Dark. |
| `05_COMPONENT_LIBRARY.md` | 1.2.0 | `Blade + Bootstrap`, struktur folder `resources/views/`, Blade `@csrf` form semantics | Selaraskan ke typed React Components (`src/components/`), batas Server vs Client Components, state dialog React, serta proteksi CSRF/SameSite + Zod. |
| `06_DATABASE_DESIGN.md` | 1.7.0 | Referensi "Laravel handles validation", konvensi Eloquent, catatan tabel Laravel `sessions`/`cache` | Selaraskan ke **Prisma ORM** (`prisma/schema.prisma`), mapping `@id`/`@map`/`@@map`, penanganan `BigInt`, disambiguasi `@relation`, optimistic locking via `updateMany` + `row_version`, serta penghapusan tabel infrastruktur Laravel. |
| `07_SYSTEM_ARCHITECTURE.md` | 1.3.0 | "Laravel Full-Stack Monolith", diagram Nginx→Laravel→Eloquent, `app/Http/`, Laravel Scheduler, eksklusi Redis/REST API | Rancang ulang menjadi **Next.js Modular Monolith** (`src/app/`, `src/modules/`, `src/jobs/`, `src/lib/`, `prisma/`), diagram arsitektur baru dengan Redis + BullMQ + Cron, deployment OCI VM (Nginx, Node.js, Redis, MySQL). |
| `08_API_SPECIFICATION.md` | 1.7.0 | "Laravel Web Routes", Post/Redirect/Get Blade form, penolakan REST API | Transformasi menjadi **Next.js REST API Specification** (`/api/auth/*`, `/api/account/*`, `/api/notifications/*`, `/api/mahasiswa/*`, `/api/guru-dosen/*`, `/api/admin/*`) beserta kontrak status HTTP JSON (`200/201/401/403/404/409/422`), Zod schema, dan semantik distribusi/otorisasi yang dipertahankan. |
| `09_TESTING_STRATEGY.md` | 1.5.0 | "Laravel Web Application", PHPUnit Feature/Unit, SQLite in-memory, Laravel factories/seeders | Selaraskan ke **Vitest** (Unit & Integration/API + Prisma MySQL test DB + BullMQ worker tests) dan **Playwright + `@axe-core/playwright`** (E2E & WCAG A/AA), mempertahankan seluruh matriks `T-*`. |
| `10_IMPLEMENTATION_PLAN.md` | 1.7.0 | "Incremental Laravel Full-Stack delivery", fase pembangunan Laravel | Rancang ulang menjadi roadmap migrasi **Next.js + React + TypeScript** (Phase 1 Audit & Docs Realignment s.d. Phase 9 OCI Cutover), risiko Prisma/BullMQ/Redis, dan approval gates baru. |

---

## Ringkasan Penyelesaian Phase 1F–1H (`CP-1`, 2026-11-29)

- **Phase 1F (`v2.0.0`):** Seluruh 11 dokumen inti (`00_*` s.d. `10_*`) diselaraskan ke arsitektur Next.js Modular Monolith.
- **Phase 1G (`DOC-16`):** Validasi empiris dijalankan terhadap MySQL `8.4.13` (`caching_sha2_password` cold-start `?allowPublicKeyRetrieval=true`), Prisma `7.10.1`, Better Auth `1.7.29` (`generateId: "serial"`, `User.id @map("id_user")`, tabel `auth_sessions`/`auth_accounts`/`auth_verifications`), `bcryptjs@3.0.3` terhadap hash legacy `$2y$12$`, BullMQ `6.7.10` + `ioredis 6.1.0` + Redis `8.0.6` (`noeviction`), dan kompatibilitas Zod `4.6.7`.
- **Phase 1H (`v2.1.0`):** Seluruh 13 dokumen Phase 1 (`00_*`–`10_*`, `15_*`, `16_*`) dan `README.md` telah dikunci pada **versi `2.1.0`** sesuai tech stack 5 kategori dan pembagian Phase `1–9` (`CP-1` selesai).

