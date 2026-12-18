# 09 — TESTING STRATEGY

| Metadata | Value |
|---|---|
| Document ID | DOC-09 |
| Version | 2.2.0 |
| Status | Approved & Synchronized Baseline — SDLC Stage 6 (v2.2.0) |
| Parent | `02_SRS.md` (v2.2.0), `08_API_SPECIFICATION.md` (v2.2.0) |
| Target | Next.js `15.5.29` + React `19.3.1` + TypeScript `5.9.3` Web Application + REST API |
| Test Stack | Vitest `5.1.2` (Unit & Integration/API), Playwright `1.65.1` + `@axe-core/playwright` (E2E & A11y), Node.js Native Load Test (`scripts/load-test.mjs`), TypeScript `5.9.3`, ESLint `9.39.5` |
| QA & UAT Report | `docs/18_UAT_AND_QA_REPORT.md` |

## 1. Purpose

Testing validates product behavior, server-side authorization, data integrity, BullMQ + Redis job reliability, responsive UX, and deployment readiness. Tests must trace to SRS requirements (`02_SRS.md`) and must not assume a UI-hidden action is secure.

## 2. Test levels

### Unit tests (`Vitest 5.1.2`)
- **Zod `4.6.7`** validation schemas (boundary values, invalid enums, required fields, `durasi_menit > 0`, format `tahun_akademik`, `z.coerce.bigint().positive()`).
- Pure Policy authorization functions (`personalTaskPolicy`, `academicTaskPolicy`, `academicProgressPolicy`, `coursePolicy`, `enrollmentPolicy`, `accountPolicy`, `studyActivityPolicy`, `notificationPolicy`).
- Domain calculations, `EnrollmentStatus` transition guards, `dedup_key` builders, `Asia/Jakarta` ↔ UTC date helpers, `BigInt`-safe serializer (`serializeBigInt`), serta kompatibilitas hash `bcryptjs@3.0.3` terhadap hash legacy `$2y$12$` dan hash baru `$2b$12$`.

### Integration & API tests (`Vitest 5.1.2` + Test MySQL `8.4` + Prisma `7.10.1` + Redis `8`)
- Next.js REST API Route Handlers (`/api/...`) termasuk HTTP status (`200`, `201`, `401`, `403`, `404`, `409`, `422`), JSON schema, dan session cookie flags.
- Autentikasi **Better Auth `1.7.29`** (`username()` plugin, pemetaan `User.id @map("id_user")`, `auth_sessions`/`auth_accounts`, guard `is_active`, dan forced password rotation).
- Domain services & Prisma transactions (`prisma.$transaction`), unique constraints, optimistic locking (`row_version` → `409 Conflict`).
- Academic task distribution & late enrollment idempotency.
- Account/course/task archive & restore invariants.
- Notification ownership, deduplication, H-1 deadline, 60-minute reminder, 90-day retention cleanup.
- **BullMQ `6.7.10`** (`ioredis 6.1.0`) worker job execution, idempotent retries, dan `upsertJobScheduler` pada **Redis `8.0.6`**.

### Browser / E2E & Accessibility tests (`Playwright 1.65.1` + `@axe-core/playwright`)
- Registration and login (including temporary password rotation redirect).
- Role-based navigation (Mahasiswa, Guru/Dosen, Admin).
- Personal task & study activity workflows + archive confirmation modals.
- Academic task creation/distribution/progress update/close/correction.
- Admin account archive/restore, enrollment, and read-only monitoring.
- Light/Dark theme persistence across reloads and responsive navigation (desktop `1280px`, tablet `768px`, mobile `390px`).
- Automated accessibility checks (`wcag2a`, `wcag2aa`) targeting `0 violations`.

### Performance & Load tests (`scripts/load-test.mjs` — `npm run test:load`)
- Mengukur *throughput* (`req/s`), *error rate* (`%`), serta latensi `min / avg / p50 / p95 / p99 / max` pada permintaan *concurrent* terhadap `/api/health`, `/`, `/login`, dan endpoint target lainnya.
- Memverifikasi kepatuhan terhadap target SLA `SRS-NFR-PERF-002` (`p95 <= 500 ms` dan `errorRate === 0%`).

### User Acceptance Testing (UAT — `docs/18_UAT_AND_QA_REPORT.md`)
- Pengujian penerimaan akhir mencakup `17` skenario lintas 4 peran (*Visitor/Shared, Mahasiswa, Guru/Dosen, Admin*), daftar perbaikan bug (*Bug Fix Log*), dan berita acara persetujuan rilis.

### Operational tests
- BullMQ worker & Redis connectivity health check (`/api/health`).
- Cron + BullMQ Job Scheduler execution verification.
- MySQL backup creation and restore verification.
- HTTPS, Origin/CSRF check, and secure cookie flags (`Secure`, `HttpOnly`, `SameSite`).
- MySQL and Redis not publicly exposed.

## 3. Test environment

- Dedicated test **MySQL 8.4 LTS (`InnoDB`, `utf8mb4`)** database (`DATABASE_URL` test instance; bukan SQLite maupun MariaDB) and dedicated **Redis 8** test DB/prefix — never production data.
- Deterministic Prisma seed/factory helpers (`tests/helpers/factories.ts`).
- Isolated user accounts for all three roles.
- Controlled system clock (`vi.useFakeTimers()` / injected `now: Date`) for scheduled reminder & 72h temporary password expiry tests.

## 4. Core test matrix (dipertahankan dari baseline)

| Test ID | Scenario | Expected result | SRS |
|---|---|---|---|
| T-AUTH-01 | Mahasiswa registers valid data | Student account/profile created (`201`) | AUTH-001/002 |
| T-AUTH-02 | Public registration submits Admin role | Rejected or role forced to `mahasiswa` | AUTH-012 |
| T-AUTH-03 | Valid username/password login | Session established and `HttpOnly` cookie set | AUTH-003/004 |
| T-AUTH-04 | Invalid credentials | Generic `401`/`422` error without user enumeration | AUTH-003 |
| T-AUTH-05 | Logout then revisit protected API/page | Session invalidated (`401` / redirect `/login`) | AUTH-005/006 |
| T-AUTH-06 | Inactive account login or active session | Denied (`401`/`403`) | AUTH-013 |
| T-AUTH-07 | Admin issues temporary password | Protected operation succeeds, password returned once | AUTH-010 |
| T-AUTH-08 | Login with temporary password & expired temp password | Redirect/block non-password routes; expired temp password rejected | AUTH-014 |
| T-AUTH-09 | Direct API request without required Policy permission | Denied server-side (`403` role / `404` foreign resource) | AUTH-007/015 |
| T-TASK-01 | Student creates personal task | Own task saved (`201`) | TASK-001 |
| T-TASK-02 | Student accesses another student's task | Returns `404` (not disclosed) | TASK-010 |
| T-TASK-03 | Personal task without course | Accepted | TASK-006 |
| T-TASK-04 | Personal task with invalid priority/status | Zod validation fails (`422`) | TASK-007/008 |
| T-TASK-05 | Completed/archived task appears in history | Record retained | TASK-009 |
| T-ACAD-01 | Lecturer creates task in assigned course | Definition stored | ACAD-001/002 |
| T-ACAD-02 | Lecturer creates task in unassigned course | Denied (`403`/`422`) | ACAD-001 |
| T-ACAD-03 | New academic task with N enrolled students | One initial progress per eligible student | ACAD-004/005 |
| T-ACAD-04 | Distribution invoked twice | No duplicate progress | ACAD-007/009 |
| T-ACAD-05 | Existing progress is re-distributed | Status unchanged | ACAD-008 |
| T-ACAD-06 | Student enrolls after task creation; task open | Missing progress created | ACAD-006 |
| T-ACAD-07 | Student enrolls after task closed | No progress created | ACAD-015 |
| T-ACAD-08 | Deadline passed but task open | Eligibility follows closure, not deadline | ACAD-014 |
| T-ACAD-09 | Student updates own progress | Status updated + `row_version` incremented | ACAD-010 |
| T-ACAD-10 | Student updates another student's progress | Denied (`404`) | ACAD-010 |
| T-ACAD-11 | Lecturer corrects progress in own course | Update and actor recorded | ACAD-012 |
| T-ACAD-12 | Admin attempts progress mutation | Denied (`403`) | ACAD-013 |
| T-ACAD-13 | Student updates progress after task is closed | Denied; progress unchanged | ACAD-019 |
| T-ACAD-14 | Lecturer corrects progress after task is closed | Allowed; actor recorded | ACAD-019 |
| T-ACAD-15 | Student or lecturer updates progress on archived task | Denied for both roles | ACAD-019 |
| T-STUDY-01 | Student creates activity with positive duration | Saved | STUDY-001/006 |
| T-STUDY-02 | Duration zero or negative | Zod rejects (`422`) | STUDY-006 |
| T-STUDY-03 | Lecturer/Admin attempts to view private activity | Denied (`403`/`404`) | STUDY-009 |
| T-STUDY-04 | Another student accesses study activity via ID | Returns `404` | STUDY-009 |
| T-ENR-01 | Duplicate same-period enrollment | No duplicate row | ENR-003 |
| T-ENR-02 | Same-period reactivation | Existing row reactivated, `tanggal_daftar` preserved | ENR-006 |
| T-ENR-03 | Different academic period | New row accepted | ENR-006 |
| T-ENR-04 | Enrollment cancelled | Existing progress retained | ENR-007 |
| T-ENR-05 | Enrollment transitions & `Ditolak` guard | Valid transitions succeed; `Ditolak` reactivation rejected | ENR-004 |
| T-ACC-01 | Admin updates student/lecturer account | Only `nama_lengkap` updated; immutable fields ignored | AUTH-009 |
| T-NOTIF-01 | User opens own notification list | Own notifications only | NOTIF-002 |
| T-NOTIF-02 | User marks another user's notification read | Denied (`404`) | NOTIF-002/003 |
| T-NOTIF-03 | Same event processed twice | One notification per recipient | NOTIF-005 |
| T-NOTIF-04 | Academic task distributed to three students | Three notifications; reprocessing adds none | NOTIF-005 |
| T-NOTIF-05 | Cleanup runs with notifications older than 90 days | Only rows older than 90 days are removed | NOTIF-008 |
| T-NOTIF-06 | Personal task deadline passes | No personal deadline notification is created | NOTIF-007 |
| T-NOTIF-07 | Academic task deadline is H-1 | One notification per unfinished progress | NOTIF-007 |
| T-NOTIF-08 | Study activity starts in 60 minutes | One notification for `Direncanakan` only | NOTIF-007 |
| T-NOTIF-09 | Notification recipient is inactive or archived | No new notification is created | NOTIF-010 |
| T-ARCH-01 | Course archived | New distribution blocked; history retained | ARCH-002/004 |
| T-ARCH-02 | Student archived | Login blocked; new distribution blocked; history retained | ARCH-002/005/006 |
| T-ARCH-03 | Hard delete parent with history | Restricted (`RESTRICT` FK) | ARCH-003 |
| T-ARCH-04 | Restore archived student | Account active; no backfill of missed progress | ARCH-006 |
| T-ARCH-05 | Archive lecturer with a non-archived course | Rejected (`422`); lecturer remains active | ARCH-007 |
| T-ARCH-06 | Archive and restore lecturer without active courses | Archive deactivates; restore reactivates | ARCH-006/007 |

## 5. Authorization & concurrency test matrix

Every protected API endpoint and page must test:
- unauthenticated access (`401` / redirect `/login`);
- wrong role (`403`);
- wrong ownership (`404` per `REC-12`);
- wrong course relationship (`403`/`404`);
- archived/closed resource conditions;
- forged IDs in JSON body or URL params.

Concurrency tests (`Promise.all` against MySQL 8.4):
1. Two concurrent requests creating the same enrollment.
2. Two concurrent academic distribution jobs / BullMQ retries.
3. Student enrollment concurrent with academic task creation.
4. Student progress update concurrent with lecturer correction (`row_version` → one succeeds, one receives `409 Conflict`).
5. Two concurrent edits to same task/course/activity (`row_version` → `409 Conflict`).
6. Concurrent notification dispatch jobs for the same event.

## 6. Definition of Done

A migrated module/feature is complete only when:
- TypeScript strict typecheck (`tsc --noEmit`) passes;
- Zod schemas, Policy modules, and Service layer unit + integration tests pass in Vitest against MySQL 8.4;
- Playwright E2E + `@axe-core/playwright` (`0 violations`) pass for affected UI flows;
- Production build (`next build`) succeeds without errors.
