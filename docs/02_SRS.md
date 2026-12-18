# 02 — SOFTWARE REQUIREMENTS SPECIFICATION (SRS)

| Metadata | Value |
|---|---|
| Document ID | DOC-02 |
| Version | 2.2.0 |
| Status | Approved & Synchronized Baseline — SDLC Stage 1 (v2.2.0) |
| Target | Full-Stack Next.js `15.5.29` + React `19.3.1` + TypeScript `5.9.3` Web Application + REST API (Session & JWT) |
| Parent | `01_PRD.md` (v2.2.0) |

## 1. Purpose and conventions

This SRS converts product requirements into testable system requirements. Requirement identifiers are stable references; refinements should preserve IDs where semantics remain unchanged.

Priority: `MUST`, `SHOULD`, `COULD`. Status: `USER-DECIDED`, `SOURCE-DEFINED`, `PROPOSED`, `TBD`.

## 2. System context

The system is a full-stack **Next.js `15.5.29` (App Router) + React `19.3.1` + TypeScript `5.9.3` Modular Monolith** application running on **Node.js `22 LTS`**. Browser requests are handled by Nginx and Next.js. Next.js serves server-rendered/client-hydrated React pages and REST API Route Handlers (`/api/...`), authenticates users via **Better Auth `1.7.29`** with HTTP-only stateful database sessions (`auth_sessions`, `auth_accounts`, `auth_verifications`), validates inputs using **Zod `4.6.7`**, applies server-side **Policy** modules (`Role Guard + Policy Layer`), executes domain services, and accesses **MySQL `8.4 LTS` (`InnoDB`, `utf8mb4`)** strictly **server-side only** via **Prisma ORM `7.10.1`** (`@prisma/adapter-mariadb`, **Prisma Migrate**). Background and scheduled notification/cleanup workloads run via **BullMQ `6.7.10` (`ioredis 6.1.0`) + Redis `8`** and **Linux Cron + BullMQ Job Scheduler**. Browser-side JavaScript/React enhances interaction and client validation UX, but is never an authority for security or business rules.

## 3. User classes

| Role | Description |
|---|---|
| Visitor | Can access login and student registration pages only. |
| Mahasiswa | Own personal tasks, own study activities, own academic progress, enrolled courses, own notifications. |
| Guru/Dosen | Assigned courses, academic task definitions, progress monitoring/correction within assigned courses, own notifications. |
| Admin | Student and lecturer accounts, enrollment, course administration, read-only academic monitoring, own notifications. |

## 4. Functional requirements

### 4.1 Authentication and account

| ID | Requirement | Priority |
|---|---|---|
| SRS-AUTH-001 | The system shall allow a visitor to register a Mahasiswa account. | MUST |
| SRS-AUTH-002 | Registration and all state-changing API/form inputs shall be validated on the server using **Zod `4.6.7`** schemas. | MUST |
| SRS-AUTH-003 | The system shall authenticate using username and password. | MUST |
| SRS-AUTH-004 | Successful login shall create a verified server-backed authenticated session stored in an `HttpOnly`, `Secure` (production), `SameSite` cookie. | MUST |
| SRS-AUTH-005 | Logout shall invalidate the current session on the server and clear the session cookie. | MUST |
| SRS-AUTH-006 | Authenticated pages and API routes shall require a valid session. | MUST |
| SRS-AUTH-007 | Role and resource authorization shall be enforced server-side. | MUST |
| SRS-AUTH-008 | Admin shall be able to create Guru/Dosen accounts. | MUST |
| SRS-AUTH-009 | Admin shall be able to manage permitted Mahasiswa account fields and active state. | MUST |
| SRS-AUTH-010 | Admin shall be able to issue a temporary password through a protected workflow. | MUST |
| SRS-AUTH-011 | Passwords shall be stored only as secure cryptographic hashes using **`bcryptjs 3.0.3`** (supporting legacy `$2y$12$` verification and `$2b$12$` for new hashes) on Node.js/TypeScript. | MUST |
| SRS-AUTH-012 | Public registration shall not allow a user to select Admin or Guru/Dosen role. | MUST |
| SRS-AUTH-013 | Deactivated accounts shall not be allowed to establish a new authenticated session, and existing sessions of deactivated users shall be rejected. | MUST |
| SRS-AUTH-014 | The application shall provide a password-change workflow for authenticated users, and shall force a temporary password to be changed on first login. | MUST |
| SRS-AUTH-015 | Resource-level authorization shall be implemented through dedicated server-side Policy modules (`src/modules/*/policy.ts`) in addition to role guards and server-side Prisma query scoping. | MUST |
| SRS-AUTH-016 | For API testing clients (Bruno) and mobile client integration, the system shall also support signed HS256 **JWT Bearer** authentication (`/api/auth/jwt/login`, `/refresh`, `/logout`) with `15-minute` access tokens, `7-day` refresh token rotation, and Redis-backed `jti` revocation, enforcing the exact same `is_active`, `must_change_password`, and Policy checks as cookie sessions. | MUST |
| SRS-AUTH-017 | Stateful web sessions (`auth_sessions`) shall enforce a configurable lifetime defaulting to `7200 seconds` (2 hours) with `3600 seconds` sliding refresh (`SESSION_LIFETIME_SECONDS`). | MUST |

### 4.2 Personal tasks

| ID | Requirement | Priority |
|---|---|---|
| SRS-TASK-001 | Mahasiswa shall create a personal task. | MUST |
| SRS-TASK-002 | Mahasiswa shall view a paginated list of own personal tasks. | MUST |
| SRS-TASK-003 | Mahasiswa shall view a personal task detail. | MUST |
| SRS-TASK-004 | Mahasiswa shall update an owned personal task. | MUST |
| SRS-TASK-005 | Mahasiswa shall archive an owned personal task according to lifecycle rules. | MUST |
| SRS-TASK-006 | A personal task may have no course or one course context. | MUST |
| SRS-TASK-007 | Task priority shall be one of Rendah, Sedang, Tinggi. | MUST |
| SRS-TASK-008 | Task status shall be one of Belum Dikerjakan, Sedang Dikerjakan, Selesai. | MUST |
| SRS-TASK-009 | Completed tasks shall remain available in history. | MUST |
| SRS-TASK-010 | The system shall prevent one student from reading or modifying another student's personal task. | MUST |
| SRS-TASK-011 | The UI shall distinguish personal tasks from academic tasks. | MUST |
| SRS-TASK-012 | The system shall not expose ownership transfer unless separately approved. | MUST |

### 4.3 Academic tasks and progress

| ID | Requirement | Priority |
|---|---|---|
| SRS-ACAD-001 | Guru/Dosen shall create an academic task for a course they manage. | MUST |
| SRS-ACAD-002 | Academic task shall require a course. | MUST |
| SRS-ACAD-003 | Academic task definition shall be stored once, not duplicated per student. | MUST |
| SRS-ACAD-004 | At creation, the system shall create initial progress for every eligible enrolled student. | MUST |
| SRS-ACAD-005 | Initial progress shall be Belum Dikerjakan. | MUST |
| SRS-ACAD-006 | A student enrolling later shall receive progress for academic tasks that are not closed and not archived. | MUST |
| SRS-ACAD-007 | Distribution shall be idempotent. | MUST |
| SRS-ACAD-008 | Existing progress shall never be reset by re-distribution. | MUST |
| SRS-ACAD-009 | Progress shall be unique per academic task and student. | MUST |
| SRS-ACAD-010 | A student shall update only their own progress. | MUST |
| SRS-ACAD-011 | Guru/Dosen shall monitor progress for academic tasks in assigned courses. | MUST |
| SRS-ACAD-012 | Authorized Guru/Dosen may correct progress within assigned courses; actor identity shall be stored. | MUST |
| SRS-ACAD-013 | Admin monitoring shall be read-only. | MUST |
| SRS-ACAD-014 | Deadline shall not be used as the eligibility condition for late distribution. | MUST |
| SRS-ACAD-015 | Closing an academic task shall stop new progress distribution. | MUST |
| SRS-ACAD-016 | Leaving a course shall not delete existing progress history. | MUST |
| SRS-ACAD-017 | Progress updates shall not modify academic task definition fields. | MUST |
| SRS-ACAD-018 | Only the three approved task statuses shall be offered. | MUST |
| SRS-ACAD-019 | After an academic task is closed, a student shall not update its progress; an assigned lecturer may still correct it with actor audit. An archived academic task shall be locked for all roles. | MUST |

### 4.4 Study activities

| ID | Requirement | Priority |
|---|---|---|
| SRS-STUDY-001 | Mahasiswa shall create a personal study activity. | MUST |
| SRS-STUDY-002 | Mahasiswa shall list and view own study activities. | MUST |
| SRS-STUDY-003 | Mahasiswa shall update an owned study activity. | MUST |
| SRS-STUDY-004 | Mahasiswa shall archive an owned study activity according to lifecycle rules. | MUST |
| SRS-STUDY-005 | A study activity may optionally reference a course. | MUST |
| SRS-STUDY-006 | Duration shall be a positive integer number of minutes. | MUST |
| SRS-STUDY-007 | Status shall be Direncanakan, Sedang Berlangsung, or Selesai. | MUST |
| SRS-STUDY-008 | Completed activities shall remain accessible in history. | MUST |
| SRS-STUDY-009 | Guru/Dosen and Admin shall not access the content of personal study activities. | MUST |

### 4.5 Courses and enrollment

| ID | Requirement | Priority |
|---|---|---|
| SRS-COURSE-001 | Each course shall reference exactly one Guru/Dosen. | MUST |
| SRS-COURSE-002 | One Guru/Dosen may be assigned to multiple courses. | MUST |
| SRS-COURSE-003 | Guru/Dosen shall manage only assigned courses. | MUST |
| SRS-COURSE-004 | Admin shall manage course data within administrative scope. | MUST |
| SRS-COURSE-005 | Mahasiswa shall view only courses in which they are enrolled. | MUST |
| SRS-ENR-001 | Admin shall create/manage student enrollment. | MUST |
| SRS-ENR-002 | Enrollment shall record academic year and semester. | MUST |
| SRS-ENR-003 | Enrollment uniqueness shall be student + course + academic year + semester. | MUST |
| SRS-ENR-004 | Only Terdaftar enrollment shall receive new academic task progress. | MUST |
| SRS-ENR-005 | Dibatalkan and Selesai enrollment records shall be retained. | MUST |
| SRS-ENR-006 | Re-enrollment in the same period shall reactivate the existing row; a different period creates a new row. | MUST |
| SRS-ENR-007 | Enrollment changes shall not delete existing academic progress. | MUST |

### 4.6 Notifications

| ID | Requirement | Priority |
|---|---|---|
| SRS-NOTIF-001 | The system shall persist notifications in MySQL. | MUST |
| SRS-NOTIF-002 | A user shall view only their own notifications. | MUST |
| SRS-NOTIF-003 | A user shall mark their own notification as read. | MUST |
| SRS-NOTIF-004 | **Linux Cron + BullMQ `6.7.10` Job Scheduler** backed by **Redis `8`** (`ioredis 6.1.0`) shall enqueue and execute configured reminder and cleanup jobs via BullMQ workers. | MUST |
| SRS-NOTIF-005 | Notification creation shall use a deduplication key scoped per recipient, so one event may notify many recipients without collision. | MUST |
| SRS-NOTIF-006 | Email and browser push shall not be required for MVP. | MUST |
| SRS-NOTIF-007 | Notifications shall be generated for academic task distribution, academic task deadline H-1, and study activity 60 minutes before start, using `Asia/Jakarta` display time. | MUST |
| SRS-NOTIF-008 | Notifications older than 90 days shall be removed by a scheduled cleanup job. | MUST |
| SRS-NOTIF-009 | No per-user notification preferences shall be required in MVP. | MUST |
| SRS-NOTIF-010 | Notifications shall be sent only to active, non-archived users. | MUST |

### 4.7 Archive and history

| ID | Requirement | Priority |
|---|---|---|
| SRS-ARCH-001 | Task, course, student, lecturer, and study activity archive shall use soft archive where defined. | MUST |
| SRS-ARCH-002 | Archive shall preserve related progress and history. | MUST |
| SRS-ARCH-003 | Hard deletion shall be blocked where it would erase required history or violate restrictive FK rules. | MUST |
| SRS-ARCH-004 | Archived courses shall not receive new academic task distribution. | MUST |
| SRS-ARCH-005 | Archived students shall not receive new distribution. | MUST |
| SRS-ARCH-006 | Archiving a student or lecturer shall deactivate the account; restoring shall reactivate it without backfilling missed academic progress. | MUST |
| SRS-ARCH-007 | A lecturer shall not be archived while assigned to a non-archived course. | MUST |

### 4.8 Holiday-Aware Study Planner & Expert System Integration

| ID | Requirement | Priority |
|---|---|---|
| SRS-PLAN-001 | Authenticated users shall retrieve Indonesian public holidays via `GET /api/integrations/holidays` (`year` validated `2000..2100`), fetched server-side from a hardcoded `https://date.nager.at` upstream endpoint (SSRF-safe) with a `5000 ms` timeout and cached in Redis for `24 hours`. | MUST |
| SRS-PLAN-002 | Mahasiswa shall retrieve personalized study priority recommendations via `GET /api/mahasiswa/study-recommendations`, combining active personal tasks, unfinished academic progress, and planned study activities with public holiday data. | MUST |
| SRS-PLAN-003 | The deterministic **Forward-Chaining Expert Engine (`R1`–`R6`)** shall compute an `urgencyScore` (`0..100`), urgency level (`KRITIS`, `TINGGI`, `SEDANG`, `RENDAH`), recommended study duration, and shifted pre-holiday start date when a deadline collides with a public holiday or weekend. | MUST |
| SRS-PLAN-004 | If the external holiday API fails or times out and no Redis cache is available, `GET /api/mahasiswa/study-recommendations` shall degrade gracefully (`holidaySyncStatus: "degraded"`) and continue returning internal task recommendations with a warning banner. | MUST |
| SRS-PLAN-005 | Integration and recommendation endpoints shall enforce Redis-backed per-user rate limiting (`30 requests / 60 seconds`) and return standardized upstream error codes (`502` / `504`) on direct `/api/integrations/holidays` failures. | MUST |

## 5. Non-functional requirements

### 5.1 Security
- `SRS-NFR-SEC-001`: all public deployment traffic shall use HTTPS.
- `SRS-NFR-SEC-002`: all state-changing API requests and browser mutations shall enforce CSRF/Origin verification and `SameSite=Lax` (or stricter) cookie policy.
- `SRS-NFR-SEC-003`: passwords shall be hashed, never stored or logged in plaintext.
- `SRS-NFR-SEC-004`: authorization shall validate role, ownership, and resource relationship.
- `SRS-NFR-SEC-005`: session cookies shall use Secure, HttpOnly, and appropriate SameSite settings in production.
- `SRS-NFR-SEC-006`: secrets shall be stored in environment/secret configuration, not source control.
- `SRS-NFR-SEC-007`: database (MySQL) and Redis shall not be exposed publicly.
- `SRS-NFR-SEC-008`: login and sensitive account operations shall be rate-limited (e.g., Redis-backed or in-memory rate limiter).
- `SRS-NFR-SEC-009`: logs shall not contain passwords, session IDs, or temporary credentials.

### 5.2 Usability and accessibility
- `SRS-NFR-UX-001`: interface shall be responsive across desktop (`>= 1200px`), tablet (`768px–1199px`), and mobile/Android portrait (`360px–767px`, providing bottom navigation and touch-friendly targets).
- `SRS-NFR-UX-002`: core actions, modals, and mobile drawers shall be keyboard accessible with focus trapping and `Escape` dismissal.
- `SRS-NFR-UX-003`: form errors shall be programmatically associated with relevant fields (`aria-invalid`, `aria-describedby`).
- `SRS-NFR-UX-004`: Light and Dark themes shall synchronize `data-theme`, `data-bs-theme`, and CSS `color-scheme` across SSR and client components, passing automated **WCAG 2.2 AA** audits (`0 violations` via `@axe-core/playwright`).
- `SRS-NFR-UX-005`: status and active navigation state shall never be conveyed by color alone.

### 5.3 Compatibility
- `SRS-NFR-COMP-001`: support current stable modern browsers: Chromium/Chrome/Edge `>= 123`, Firefox `>= 125`, and Safari `>= 17.5` (Desktop & Mobile).
- `SRS-NFR-COMP-002`: server runtime targets Node.js `22 LTS` (`>= 22.0.0`), MySQL `8.4 LTS`, and Redis `8`.
- `SRS-NFR-COMP-003`: avoid browser-specific features without progressive fallback when they affect core functionality.

### 5.4 Reliability and integrity
- `SRS-NFR-REL-001`: multi-record business operations shall use Prisma database transactions (`prisma.$transaction`).
- `SRS-NFR-REL-002`: unique constraints shall prevent duplicate enrollment, progress, and notification events.
- `SRS-NFR-REL-003`: application shall return a recoverable error (`409 Conflict`) when a concurrent update (`row_version` mismatch) cannot safely be applied.
- `SRS-NFR-REL-004`: backup and restore procedures (`scripts/db-backup.sh` with SHA-256 checksum & `scripts/db-restore.sh`) shall be documented and verified.
- `SRS-NFR-REL-005`: BullMQ worker and Cron job scheduler failures shall be logged via structured JSON logger and diagnosable alongside `/api/health`.

### 5.5 Performance and availability
- `SRS-NFR-PERF-001`: initial SSR page load on broadband/4G connection shall target `< 2.0 seconds` under normal single-VM production load.
- `SRS-NFR-PERF-002`: internal REST API endpoints shall target p95 latency `< 500 ms` on indexed MySQL 8.4 queries.
- `SRS-NFR-PERF-003`: multi-row distribution, dashboard aggregation, and monitoring endpoints shall use batched queries (`createMany`, `Promise.all`, `groupBy`/`include`) with zero N+1 query patterns.
- `SRS-NFR-PERF-004`: external public API requests (`Nager.Date`) shall enforce a hard `5000 ms` timeout (`AbortSignal.timeout(5000)`) and `24-hour` Redis cache TTL.
- `SRS-NFR-PERF-005`: production single-VM deployment (managed by `systemd`/`PM2` auto-restart behind Nginx HTTPS) shall target `>= 99.5%` monthly uptime.

## 6. Data validation rules

All validation rules are enforced via **Zod** schemas on the server before calling domain services:
- Username must be unique (max 50 chars).
- NPM (max 20 chars) and NIP (max 30 chars) uniqueness follow their profile constraints.
- Password minimum length is at least 8 characters.
- Task title is required (max 150 chars).
- Task deadline is required for personal and academic tasks (`REC-14`).
- Priority must match master data (`Rendah`, `Sedang`, `Tinggi`).
- Task status must match master data (`Belum Dikerjakan`, `Sedang Dikerjakan`, `Selesai`).
- Academic task must have a course and creator lecturer.
- Personal task must have a Mahasiswa owner and may have a nullable course.
- Study duration must be a positive integer greater than zero.
- Study activity owner must be Mahasiswa.
- Progress must reference an academic task and a valid student.
- Enrollment unique key includes academic year (`YYYY/YYYY`) and semester (`Ganjil` | `Genap`).
- Date/time validation and storage follow UTC storage + `Asia/Jakarta` display timezone (`REC-13`).

## 7. Concurrency requirements

Concurrency strategy shall be selected per entity and operation:
- Use Prisma transactions (`prisma.$transaction`) for multi-step distribution, enrollment reactivation, archive, and account workflows.
- Use database unique constraints for duplicate prevention (`createMany` with `skipDuplicates: true`).
- Use atomic updates for read/unread flags and counters.
- Enforce optimistic locking via `row_version` (`updateMany` with `where: { ..., row_version }` checking affected row count) on personal tasks, academic task definitions, courses, study activities, and academic progress.
- Do not add a universal `row_version` to every table by default.
- Final entity-level matrix is maintained in `06_DATABASE_DESIGN.md`.

## 8. Error and response behavior

- Invalid input: return JSON `422 Unprocessable Entity` with structured field-level Zod errors on API routes, and display inline + summary errors in React UI while preserving user input.
- Unauthenticated request: redirect to `/login` for App Router pages; return `401 Unauthorized` JSON for REST API routes.
- Unauthorized action: return `403 Forbidden` for role-level denial, or `404 Not Found` for resources owned by another user (`REC-12`).
- Missing record: `404 Not Found`.
- Conflict: return `409 Conflict` with a safe conflict message and preserve user-entered form state.
- Server error: return `500 Internal Server Error` with generic message; log diagnostic details server-side without secrets.
- Empty lists: show clear empty state and relevant allowed action.
- Scheduler/Worker failure: log via structured logger and BullMQ `failed` event handler, and alert through operational monitoring mechanism (`TBD`).

## 9. End-to-End SDLC Traceability Matrix (Stage 1 → Stage 6)

| PRD Goal / Area | SRS Requirements | Stage 2 UI Screens (`03_UI_UX`) | Stage 3 & 5 Modules / API (`07`, `08`) | Stage 4 DB Tables (`06`) | Stage 6 Test Suites (`09`) |
|---|---|---|---|---|---|
| `PG-05`, `PG-07` Auth & Account | `SRS-AUTH-001..017` | `PUB-00..02`, `SH-01`, `SH-02`, `SH-04`, `AD-02..06` | `modules/auth`, `modules/accounts`, `/api/auth/*`, `/api/account/*`, `/api/admin/{students,lecturers}*` | `users`, `auth_sessions`, `auth_accounts`, `auth_verifications`, `mahasiswa`, `guru_dosen` | `auth-workflows.test.ts`, `jwt-auth.test.ts`, `phase4-master-data.test.ts` |
| `PG-01`, `PG-07` Personal Task | `SRS-TASK-001..012` | `ST-01..04`, `ST-06` | `modules/personal-tasks`, `/api/mahasiswa/tasks*`, `/api/mahasiswa/task-history` | `tugas`, `prioritas`, `status_tugas` | `phase5-student-productivity.test.ts`, `app-a11y.spec.ts` |
| `PG-02`, `PG-03` Academic Task & Progress | `SRS-ACAD-001..019` | `ST-01`, `ST-02`, `ST-05`, `GD-01`, `GD-04..09`, `AD-10` | `modules/academic-tasks`, `/api/guru-dosen/academic-tasks*`, `/api/guru-dosen/progress/*`, `/api/mahasiswa/academic-tasks/*`, `/api/admin/academic-monitoring*` | `tugas`, `tugas_akademik_progress`, `status_tugas`, `prioritas` | `phase6-academic-tasks.test.ts`, `phase8-query-optimization.test.ts` |
| `PG-04`, `PG-07` Study Activity | `SRS-STUDY-001..009` | `ST-01`, `ST-07..10` | `modules/study-activities`, `/api/mahasiswa/study-activities*`, `/api/mahasiswa/study-history` | `aktivitas_belajar`, `status_belajar` | `phase5-student-productivity.test.ts` |
| `PG-04` Study Planner & Expert System | `SRS-PLAN-001..005` | `ST-01`, `ST-13` | `modules/integrations`, `/api/integrations/holidays`, `/api/mahasiswa/study-recommendations` | `tugas`, `tugas_akademik_progress`, `aktivitas_belajar` + Redis Cache | `api-integration-expert.test.ts`, `api-integration-holidays.test.ts` |
| `PG-05` Course & Enrollment | `SRS-COURSE-001..005`, `SRS-ENR-001..007` | `ST-11..12`, `GD-02..03`, `AD-07..09` | `modules/courses`, `modules/enrollments`, `/api/*/courses*`, `/api/admin/enrollments*` | `mata_kuliah`, `mahasiswa_mata_kuliah` | `phase4-master-data.test.ts`, `phase8-query-optimization.test.ts` |
| `PG-06` Notifications | `SRS-NOTIF-001..010` | `SH-03` + Header Badge | `modules/notifications`, `jobs/*`, `/api/notifications*` | `notifikasi` + Redis BullMQ | `phase7-notifications.test.ts`, `phase7-notifications-bullmq.test.ts` |
| `PG-05`, `PG-07` Archive & Integrity | `SRS-ARCH-001..007`, `SRS-NFR-REL-*` | `ConfirmModal` across `ST-*`, `GD-*`, `AD-*` | Soft-archive services + `row_version` guards | All domain tables (`is_archived`, `row_version`) | `policy-matrix.test.ts`, `phase9-cutover-parity.test.ts` |
| `PG-08` Responsive UX & A11y | `SRS-NFR-UX-001..005`, `SRS-NFR-COMP-*` | All 41 Web & Mobile routes + Synchronized Theme | `src/lib/theme.ts`, `src/styles/*`, `AppShell`, `MobileBottomNav` | Cookie `theme` (`light` \| `dark`) | `ui-components.test.tsx`, `phase8-a11y-focus.test.tsx`, `foundation.spec.ts`, `app-a11y.spec.ts` |

## 10. Status of requirements (Zero Critical Open Items)

Seluruh kebutuhan yang sebelumnya terbuka (`PRD-TBD-016` s.d. `PRD-TBD-025`) telah dikunci pada baseline `v2.2.0`:
- **Session & Token Policy (`PRD-TBD-019`):** Stateful web session `7200s` (sliding `3600s`) + JWT Bearer (`15m` access / `7d` refresh dengan Redis `jti` revocation).
- **Browser Support Floor:** Chrome/Edge `>= 123`, Firefox `>= 125`, Safari `>= 17.5`.
- **Performance & Availability (`PRD-TBD-020`):** Initial load `< 2.0s`, API p95 `< 500ms`, upstream timeout `5000ms` + Redis cache `24h`, uptime target `99.5%`.
- **Personal Task Ownership Transfer (`PRD-TBD-017`):** Ditolak/tidak disediakan demi isolasi privasi pemilik.
- **Temporary Password (`PRD-TBD-016`), Disclosure `403`/`404` (`REC-12`), Deadline Wajib (`PRD-TBD-024`), Notifikasi (`PRD-TBD-018`), Post-Close Lock (`PRD-TBD-021`), dan Arsip/Restore (`PRD-TBD-025`):** Seluruhnya terkunci dan teruji otomatis.

## 11. Keputusan yang dipertahankan (2026-11-18 s.d. 2026-11-27)

| ID | Requirement terdampak | Keputusan |
|---|---|---|
| REC-01 | SRS-NOTIF-005 | Cakupan dedup per penerima: unique `(id_user, dedup_key)`. |
| REC-02 | SRS-TASK-*, SRS-STUDY-009 | Ownership data personal diseragamkan ke profil `mahasiswa`. |
| REC-04 / PRD-TBD-022 | SRS-ENR-004/006 | Status awal `Terdaftar`; transisi `Dibatalkan`/`Selesai` dari `Terdaftar`; reaktivasi periode sama; `Ditolak` tidak dipakai di MVP. |
| REC-07 / REC-08 / REC-09 / REC-10 | UI & API Routes | Route/halaman create/edit aktivitas belajar (`ST-08`), rekap progres mata kuliah (`GD-07`), reset temp password dosen, dan appearance settings (`theme` cookie + `data-theme`). |
| REC-11 / PRD-TBD-023 | SRS-AUTH-009 | Admin hanya mengubah `nama_lengkap`; `username`, `npm`, `nip_guru` immutable. |
| REC-12 | SRS-AUTH-007, §8 | 404 untuk resource milik pengguna lain, 403 untuk penolakan tingkat role. |
| REC-13 | §6 | Simpan timestamp UTC, tampilkan dengan timezone aplikasi (`Asia/Jakarta`). |
| REC-14 | SRS-TASK-* | `deadline` wajib untuk tugas personal dan akademik. |
| PRD-TBD-016 | SRS-AUTH-014 | Temporary password berlaku 72 jam, wajib diganti pada login pertama, route lain diblokir sampai diganti. |
| PRD-TBD-018 | SRS-NOTIF-007 s.d. 010 | Trigger: distribusi tugas akademik, deadline H-1, aktivitas belajar 60 menit sebelum mulai. Retensi 90 hari; scheduler 15 menit; tanpa preferensi; hanya pengguna aktif. |
| PRD-TBD-021 | SRS-ACAD-019 | Setelah close: mahasiswa terkunci, dosen pengampu boleh koreksi dengan audit; arsip mengunci semua. |
| PRD-TBD-025 | SRS-ARCH-005/006/007 | Arsip + restore; arsip menonaktifkan akun; dosen hanya dapat diarsipkan tanpa mata kuliah non-arsip; restore tidak membackfill progres. |
| ARCH-011 | SRS-AUTH-015 | Server-side Policy layer wajib untuk otorisasi resource di samping role guard dan query scoping. |
