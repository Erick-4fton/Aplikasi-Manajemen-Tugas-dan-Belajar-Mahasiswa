# 08 — API SPECIFICATION (NEXT.JS REST API & APP ROUTES)

| Metadata | Value |
|---|---|
| Document ID | DOC-08 |
| Version | 2.2.0 |
| Status | Approved & Synchronized Baseline — SDLC Stage 3 (v2.2.0) |
| Parent | `02_SRS.md` (v2.2.0), `07_SYSTEM_ARCHITECTURE.md` (v2.2.0) |
| Primary interface | Next.js `15.5.29` REST API Route Handlers (`/api/...`, Zod `4.6.7`) |
| OpenAPI & API Client | `docs/openapi.yaml` (OpenAPI `3.1.0`) & Koleksi Bruno `bruno/` (72 request siap jalan) |
| UI Routing | Next.js `15.5.29` App Router Pages (`41` rute pada React `19.3.1` + TypeScript `5.9.3`) |

## 1. Purpose

Dokumen ini mendefinisikan kontrak **REST API Next.js Route Handlers** (`/api/...`) serta pemetaan halaman **App Router** untuk aplikasi web Next.js + React + TypeScript. Seluruh aturan otorisasi, validasi Zod, semantik distribusi tugas akademik, dan kebijakan disclosure (`REC-12`) ditegakkan di server.

## 2. General conventions & response envelope

- **Content-Type**: `application/json; charset=utf-8`.
- **Dual Authentication Transport**:
  1. **Stateful Session Cookie** (`HttpOnly`, `SameSite=Lax`, `Secure` di produksi, TTL `7200s` di `auth_sessions`) untuk halaman SSR & browser.
  2. **JWT Bearer Token** (`Authorization: Bearer <accessToken>`, HS256, `accessToken` `15 menit`, `refreshToken` `7 hari` dengan revokasi `jti` di Redis) untuk pengujian Bruno/Postman dan klien mobile Android.
- **CSRF / Origin Protection**: Seluruh endpoint mutasi berbasis cookie (`POST`, `PUT`, `PATCH`, `DELETE`) memverifikasi header `Origin`/`Referer` terhadap `APP_URL`.
- **Validation**: Menggunakan **Zod `4.6.7` (`^4.5.4`)** schemas di server.
- **BigInt Serialization**: Seluruh ID (`BIGINT UNSIGNED`) diserialisasikan sebagai `string` secara konsisten melalui `src/lib/serializer.ts`.
- **Standard Response Format**:
  - Success (`200`, `201`): `{ "data": <payload>, "meta": { ... } }`
  - Validation Error (`422`): `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "fields": { "field": ["pesan"] } } }`
  - Unauthenticated (`401`): `{ "error": { "code": "UNAUTHENTICATED", "message": "Sesi tidak valid atau telah berakhir." } }`
  - Password Rotation Required (`403`): `{ "error": { "code": "PASSWORD_ROTATION_REQUIRED", "message": "Password sementara wajib diganti." } }`
  - Forbidden Role/State (`403`): `{ "error": { "code": "FORBIDDEN", "message": "Anda tidak memiliki akses." } }`
  - Not Found / Other User Resource (`404`, `REC-12`): `{ "error": { "code": "NOT_FOUND", "message": "Data tidak ditemukan." } }`
  - Optimistic Lock / Duplicate Conflict (`409`): `{ "error": { "code": "CONFLICT", "message": "Data telah diubah pada sesi lain." } }`
  - Rate Limit Exceeded (`429`): `{ "error": { "code": "RATE_LIMITED", "message": "Terlalu banyak permintaan." } }`
  - Upstream Holiday API Error / Timeout (`502` / `504`): `{ "error": { "code": "UPSTREAM_ERROR" | "UPSTREAM_TIMEOUT", "message": "..." } }`

## 3. REST API Endpoints

### 3.1 Auth & Public Endpoints (Better Auth `1.7.29` + Health)
| Method | Endpoint | Auth | Zod Schema | Action |
|---|---|---|---|---|
| GET | `/api/health` | Public | — | Health check app, MySQL `8.4`, Redis `8` |
| ALL | `/api/auth/[...all]` | Guest/Auth | Better Auth | Handler native **Better Auth `1.7.29`** (`username()` plugin, `/sign-in/username`, session cookie `auth_sessions`, sign-out) |
| POST | `/api/auth/login` | Guest | `loginSchema` | Wrapper opsional/rate limit 5/menit atas `/sign-in/username` (**Better Auth** + `bcryptjs 3.0.3` verifier `$2y$12$`/`$2b$12$` & guard `is_active`) |
| POST | `/api/auth/register` | Guest | `registerSchema` | Endpoint transaksional kustom: buat `User` (`role: mahasiswa`) + `Account` (`providerId: 'credential'`) + `Mahasiswa` secara atomik |
| POST | `/api/auth/logout` | Auth | — | Hapus sesi server Better Auth (`auth_sessions`) & clear cookie |
| GET | `/api/auth/me` | Auth (Cookie/JWT) | — | Ambil info akun & profil aktif + flag `must_change_password` |
| POST | `/api/auth/jwt/login` | Guest | `loginSchema` | Terbitkan pasangan JWT Bearer `accessToken` (`15m`) & `refreshToken` (`7d`) + rate limit 5/menit |
| POST | `/api/auth/jwt/refresh` | Refresh Token | `jwtRefreshSchema` | Rotasi pasangan `accessToken` & `refreshToken` baru + cabut `jti` refresh lama di Redis |
| POST | `/api/auth/jwt/logout` | Bearer JWT | `jwtLogoutSchema` | Cabut (`revoke`) `jti` `accessToken` & `refreshToken` aktif di Redis |

### 3.2 Authenticated Shared Endpoints
| Method | Endpoint | Policy | Zod Schema | Action |
|---|---|---|---|---|
| GET | `/api/account` | `userPolicy.view` | — | Profil akun pengguna saat ini |
| PUT | `/api/account/password` | `userPolicy.updatePassword` | `updatePasswordSchema` | Ubah password & hapus flag temporary password |
| GET | `/api/account/appearance` | Auth | — | Ambil preferensi tema saat ini (cookie `theme`) |
| PATCH | `/api/account/appearance` | Auth | `appearanceSchema` | Simpan cookie `theme` (`light` \| `dark`) |
| GET | `/api/notifications` | `notificationPolicy.viewAny` | `notificationQuerySchema` | Daftar notifikasi milik pengguna + `unreadCount` |
| PATCH | `/api/notifications/[id]/read` | `notificationPolicy.markRead` | — | Tandai satu notifikasi milik sendiri telah dibaca (idempotent) |
| PATCH | `/api/notifications/read-all` | `notificationPolicy.markAllRead` | — | Tandai seluruh notifikasi milik sendiri telah dibaca |
| GET | `/api/integrations/holidays` | Auth (All Roles) | `holidaysQuerySchema` | Ambil daftar hari libur nasional Indonesia (`Nager.Date`, cache Redis `24h`, timeout `5s`, rate limit `30/m`) |

### 3.3 Mahasiswa Endpoints (`role: mahasiswa`)
| Method | Endpoint | Policy | Zod Schema | Action |
|---|---|---|---|---|
| GET | `/api/mahasiswa/dashboard` | `role:mahasiswa` | — | Summary 4 kartu KPI, `unifiedTasks` (Akademik + Pribadi terdekat), `upcomingStudySessions`, & `items` |
| GET | `/api/mahasiswa/courses` | `role:mahasiswa` | `paginationQuerySchema` | Daftar mata kuliah dengan enrollment `Terdaftar` |
| GET | `/api/mahasiswa/courses/[id]` | `coursePolicy.view` | — | Detail mata kuliah & daftar tugas akademik terkait |
| GET | `/api/mahasiswa/tasks` | `personalTaskPolicy.viewAny` | `taskFilterSchema` | Daftar tugas personal + tugas akademik aktif milik mahasiswa |
| POST | `/api/mahasiswa/tasks/personal` | `personalTaskPolicy.create` | `createPersonalTaskSchema` | Buat tugas personal baru (default prioritas `Sedang`) |
| GET | `/api/mahasiswa/tasks/personal/[id]` | `personalTaskPolicy.view` | — | Detail tugas personal milik sendiri (`404` jika milik orang lain) |
| PUT | `/api/mahasiswa/tasks/personal/[id]` | `personalTaskPolicy.update` | `updatePersonalTaskSchema` | Update tugas personal + validasi `row_version` (`409` jika stale) |
| PATCH | `/api/mahasiswa/tasks/personal/[id]/archive` | `personalTaskPolicy.archive` | — | Soft-archive tugas personal |
| GET | `/api/mahasiswa/task-history` | `personalTaskPolicy.viewAny` | `paginationQuerySchema` | Riwayat tugas selesai/arsip |
| GET | `/api/mahasiswa/academic-tasks/[id]` | `academicTaskPolicy.view` | — | Definisi tugas akademik (read-only) + progres mahasiswa |
| PATCH | `/api/mahasiswa/academic-tasks/[id]/progress` | `academicProgressPolicy.update` | `updateAcademicProgressSchema` | Update status progres sendiri + `row_version`; ditolak jika `is_closed`/`is_archived` |
| GET | `/api/mahasiswa/study-activities` | `studyActivityPolicy.viewAny` | `studyFilterSchema` | Daftar aktivitas belajar aktif milik sendiri |
| POST | `/api/mahasiswa/study-activities` | `studyActivityPolicy.create` | `createStudyActivitySchema` | Buat aktivitas belajar (`durasi_menit > 0`) |
| GET | `/api/mahasiswa/study-activities/[id]` | `studyActivityPolicy.view` | — | Detail aktivitas belajar milik sendiri |
| PUT | `/api/mahasiswa/study-activities/[id]` | `studyActivityPolicy.update` | `updateStudyActivitySchema` | Update aktivitas belajar + validasi `row_version` |
| PATCH | `/api/mahasiswa/study-activities/[id]/archive` | `studyActivityPolicy.archive` | — | Soft-archive aktivitas belajar |
| GET | `/api/mahasiswa/study-history` | `studyActivityPolicy.viewAny` | `paginationQuerySchema` | Riwayat aktivitas belajar selesai/arsip |
| GET | `/api/mahasiswa/study-recommendations` | `role:mahasiswa` | `studyRecommendationsQuerySchema` | Evaluasi *Holiday-Aware Study Planner* & Sistem Pakar *Forward-Chaining* (`R1–R6`) + *graceful degradation* |

### 3.4 Guru/Dosen Endpoints (`role: guru_dosen`)
| Method | Endpoint | Policy | Zod Schema | Action |
|---|---|---|---|---|
| GET | `/api/guru-dosen/dashboard` | `role:guru_dosen` | — | Ringkasan mata kuliah, tugas terbuka, progres belum selesai |
| GET | `/api/guru-dosen/courses` | `role:guru_dosen` | `paginationQuerySchema` | Daftar mata kuliah yang diampu |
| GET | `/api/guru-dosen/courses/[id]` | `coursePolicy.view` | — | Detail mata kuliah yang diampu |
| PUT | `/api/guru-dosen/courses/[id]` | `coursePolicy.update` | `updateAssignedCourseSchema` | Update `nama_mata_kuliah` saja + `row_version` |
| GET | `/api/guru-dosen/courses/[id]/progress` | `coursePolicy.view` | — | Rekap progres per tugas pada mata kuliah yang diampu (`GD-07`, REC-08) |
| GET | `/api/guru-dosen/academic-tasks` | `academicTaskPolicy.viewAnyAcademic` | `taskFilterSchema` | Daftar tugas akademik pada mata kuliah yang diampu |
| POST | `/api/guru-dosen/academic-tasks` | `academicTaskPolicy.createAcademic` | `createAcademicTaskSchema` | Buat definisi tugas akademik + distribusi idempotent + notifikasi |
| GET | `/api/guru-dosen/academic-tasks/[id]` | `academicTaskPolicy.view` | — | Detail definisi tugas akademik |
| PUT | `/api/guru-dosen/academic-tasks/[id]` | `academicTaskPolicy.manageAcademic` | `updateAcademicTaskSchema` | Update definisi tugas akademik + `row_version` |
| PATCH | `/api/guru-dosen/academic-tasks/[id]/close` | `academicTaskPolicy.manageAcademic` | — | Tutup tugas akademik (idempotent, hentikan distribusi baru) |
| GET | `/api/guru-dosen/academic-tasks/[id]/progress` | `academicTaskPolicy.view` | `paginationQuerySchema` | Daftar progres seluruh mahasiswa terdaftar pada tugas |
| PATCH | `/api/guru-dosen/progress/[id]` | `academicProgressPolicy.correct` | `correctAcademicProgressSchema` | Koreksi progres mahasiswa pada mata kuliah diampu + `row_version`, catat `id_user_diubah_oleh` |

### 3.5 Admin Endpoints (`role: admin`)
| Method | Endpoint | Policy | Zod Schema | Action |
|---|---|---|---|---|
| GET | `/api/admin/dashboard` | `role:admin` | — | Ringkasan akun, mata kuliah, enrollment |
| GET | `/api/admin/students` | `studentPolicy.manage` | `accountQuerySchema` | Daftar & pencarian akun mahasiswa |
| GET | `/api/admin/students/[id]` | `studentPolicy.view` | — | Detail akun mahasiswa |
| PUT | `/api/admin/students/[id]` | `studentPolicy.update` | `updateAccountNameSchema` | Update `nama_lengkap` saja (REC-11) |
| PATCH | `/api/admin/students/[id]/status` | `studentPolicy.manage` | `updateAccountStatusSchema` | Aktifkan/nonaktifkan akun |
| PATCH | `/api/admin/students/[id]/archive` | `studentPolicy.archive` | — | Soft-archive mahasiswa + nonaktifkan akun |
| PATCH | `/api/admin/students/[id]/restore` | `studentPolicy.restore` | — | Restore mahasiswa + aktifkan akun (tanpa backfill) |
| POST | `/api/admin/students/[id]/temporary-password` | `studentPolicy.manage` | — | Terbitkan temporary password (dikembalikan 1x dalam response) |
| GET | `/api/admin/lecturers` | `lecturerPolicy.manage` | `accountQuerySchema` | Daftar & filter akun guru/dosen |
| POST | `/api/admin/lecturers` | `lecturerPolicy.manage` | `createLecturerSchema` | Buat akun guru/dosen + temporary password 1x |
| GET | `/api/admin/lecturers/[id]` | `lecturerPolicy.view` | — | Detail akun guru/dosen |
| PUT | `/api/admin/lecturers/[id]` | `lecturerPolicy.update` | `updateAccountNameSchema` | Update `nama_lengkap` saja (REC-11) |
| PATCH | `/api/admin/lecturers/[id]/archive` | `lecturerPolicy.archive` | — | Arsip dosen (ditolak `422` jika masih ada mata kuliah non-arsip) |
| PATCH | `/api/admin/lecturers/[id]/restore` | `lecturerPolicy.restore` | — | Restore dosen + aktifkan akun |
| POST | `/api/admin/lecturers/[id]/temporary-password` | `lecturerPolicy.manage` | — | Terbitkan temporary password dosen (REC-09) |
| GET | `/api/admin/courses` | `coursePolicy.manage` | `courseQuerySchema` | Daftar mata kuliah |
| POST | `/api/admin/courses` | `coursePolicy.manage` | `createCourseSchema` | Buat mata kuliah & tetapkan dosen aktif |
| GET | `/api/admin/courses/[id]` | `coursePolicy.view` | — | Detail satu mata kuliah + `row_version` untuk halaman edit (`AD-07`) |
| PUT | `/api/admin/courses/[id]` | `coursePolicy.update` | `updateAdminCourseSchema` | Update mata kuliah + `row_version` |
| PATCH | `/api/admin/courses/[id]/archive` | `coursePolicy.archive` | — | Soft-archive mata kuliah |
| GET | `/api/admin/enrollments` | `enrollmentPolicy.manage` | `enrollmentQuerySchema` | Daftar enrollment |
| POST | `/api/admin/enrollments` | `enrollmentPolicy.manage` | `createEnrollmentSchema` | Buat atau reaktivasi enrollment `Terdaftar` + distribusi tugas terbuka |
| PUT | `/api/admin/enrollments/[id]` | `enrollmentPolicy.manage` | `updateEnrollmentStatusSchema` | Update status enrollment (`Terdaftar` → `Dibatalkan`/`Selesai`) |
| GET | `/api/admin/academic-monitoring` | `academicTaskPolicy.monitor` | `monitoringQuerySchema` | Monitoring tugas akademik read-only |
| GET | `/api/admin/academic-monitoring/tasks/[id]` | `academicTaskPolicy.monitor` | — | Detail tugas & progres read-only |

## 4. Route security requirements

- Seluruh route di bawah `/api/mahasiswa/*`, `/api/guru-dosen/*`, dan `/api/admin/*` wajib memeriksa sesi, `is_active`, `must_change_password`, dan `role` sebelum menjalankan handler.
- Policy module wajib memverifikasi ownership dan relasi course pada setiap request.
- Endpoint progres mahasiswa mengambil `id_mahasiswa` dari sesi pengguna login, tidak pernah mempercayai `id_mahasiswa` dari request body.
- Mutasi progres mahasiswa ditolak (`403`/`422`) jika tugas berstatus `is_closed = true` atau `is_archived = true`.
- Admin monitoring menggunakan query Prisma terpisah yang hanya memilih data tugas akademik & progres (tidak pernah join ke tugas personal atau aktivitas belajar).
- Endpoint notifikasi selalu di-scope dengan `where: { id_user: session.userId }`.

## 5. Academic distribution semantics

Create academic task (`POST /api/guru-dosen/academic-tasks`):
1. Validate lecturer and course relationship (Zod + Policy).
2. `prisma.$transaction`:
   - Insert one `tugas` definition (`task_type = 'academic'`, `id_status = null`, `id_mahasiswa_pemilik = null`).
   - Query `mahasiswa_mata_kuliah` where `status = 'Terdaftar'` and `mahasiswa.is_archived = false`.
   - `createMany({ data: missingProgressRows, skipDuplicates: true })` with status `Belum Dikerjakan`.
   - Never overwrite existing progress.
   - Create/enqueue recipient notifications with unique `(id_user, dedup_key)`.

Late enrollment (`POST /api/admin/enrollments`):
1. Enrollment created or reactivated to `Terdaftar`.
2. Find open (`is_closed = false`), non-archived (`is_archived = false`) academic tasks for the course.
3. Insert missing progress rows only (`skipDuplicates: true`).
4. Preserve existing progress.
5. Create one assignment notification per newly created progress, deduplicated.

## 6. Pagination and filtering

Endpoint daftar mendukung query parameters tervalidasi Zod: `page`, `limit`, `search`, `status`, `priority`, `type`, `archived`. Default pagination dan sorting dikembalikan pada field `meta` (`page`, `limit`, `total`, `totalPages`).
