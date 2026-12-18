# 07 — SYSTEM ARCHITECTURE

| Metadata | Value |
|---|---|
| Document ID | DOC-07 |
| Version | 2.2.0 |
| Status | Approved & Synchronized Baseline — SDLC Stage 3 (v2.2.0) |
| Parent | `01_PRD.md` (v2.2.0), `02_SRS.md` (v2.2.0), `03_UI_UX_SPECIFICATION.md` (v2.2.0) |
| Architecture | Next.js `15.5.29` Full-Stack Modular Monolith (React `19.3.1` + TypeScript `5.9.3`) |
| Deployment | One OCI VM (Nginx HTTPS, Node.js `22 LTS`, BullMQ `6.7.10` Worker, Redis `8`, MySQL `8.4 LTS`) |

## 1. Purpose and scope

Defines the Next.js Modular Monolith logical architecture, module boundaries, request lifecycle, authentication/authorization layers, BullMQ + Redis background jobs, Cron + BullMQ Job Scheduler, and single-VM OCI deployment target.

## 2. Architecture decisions

| ID | Decision | Status |
|---|---|---|
| ARCH-001 | Web Application only | USER-DECIDED |
| ARCH-002 | **Next.js (App Router) `15.5.29`** + **React `19.3.1`** + **TypeScript `5.9.3`** | USER-DECIDED (2026-11-29) |
| ARCH-003 | Next.js Full-Stack Modular Monolith dalam satu repository | USER-DECIDED (2026-11-27) |
| ARCH-004 | **MySQL 8.4 LTS** (`8.4.13`, `InnoDB`, `utf8mb4`) + **Prisma ORM `7.10.1`** (`@prisma/adapter-mariadb`) + **Prisma Migrate** (bukan PostgreSQL/MariaDB) | USER-DECIDED (2026-11-29) |
| ARCH-005 | **Better Auth `1.7.29`** Stateful Database Session (`auth_sessions`, `auth_accounts`, `auth_verifications`, `HttpOnly` cookie, plugin `username`) + `bcryptjs 3.0.3` | USER-DECIDED (2026-11-29) |
| ARCH-006 | Online-first | USER-DECIDED |
| ARCH-007 | Next.js REST API Route Handlers (`/api/...`) + Server Component reads | USER-DECIDED (2026-11-27) |
| ARCH-008 | One OCI VM for Nginx, **Node.js `22 LTS`** (Next.js App + BullMQ Worker), **Redis 8**, and **MySQL 8.4 LTS** | USER-DECIDED (2026-11-29) |
| ARCH-009 | **Bootstrap `5.3.9`** + **Bootstrap Icons `1.13.2`** + CSS Custom Properties | USER-DECIDED (REC-15) |
| ARCH-010 | **BullMQ `6.7.10`** (`ioredis 6.1.0`) + **Redis 8 (`8.0.6`)** untuk queue/cache dan **Linux Cron + BullMQ Job Scheduler** untuk pekerjaan terjadwal | USER-DECIDED (2026-11-29) |
| ARCH-011 | Server-side Resource Policy layer wajib untuk otorisasi resource | USER-DECIDED (2026-11-19) |
| ARCH-012 | Arsip/restore akun memakai soft archive + nonaktifkan/aktifkan akun | USER-DECIDED (2026-11-19) |
| ARCH-013 | **Zod `4.6.7` (`^4.5.4`)** untuk validasi skema input server-side dan shared client validation | USER-DECIDED (2026-11-29) |
| ARCH-014 | Akses database **Server-side only** pada runtime **Node.js `22 LTS`** | USER-DECIDED (2026-11-29) |
| ARCH-015 | Strategi migrasi **Replace** (Laravel → Next.js; data & skema bisnis dipertahankan sejauh kompatibel) | USER-DECIDED (2026-11-27) |
| ARCH-016 | **Dual Auth Transport:** Stateful Cookie Session untuk SSR/Browser + **HS256 JWT Bearer** (`15m` access / `7d` refresh + Redis `jti` revocation) untuk Bruno/API & Mobile Client | USER-DECIDED (2026-12-01) |
| ARCH-017 | **External API & Expert Engine:** Integrasi SSRF-safe `Nager.Date` + Redis cache `24h` + mesin deterministik *Forward-Chaining* (`R1–R6`), tanpa ketergantungan Object Storage eksternal pada v2.2 karena tidak ada fitur unggah berkas | USER-DECIDED (2026-12-01) |

### 2.1 Finalized 5-Category Tech Stack Baseline

| Kategori | Komponen | Teknologi & Versi Terverifikasi | Catatan Implementasi |
|---|---|---|---|
| **1. Core Stack** | Framework, UI, TS, Runtime, CSS, Icons | Next.js `15.5.29`, React `19.3.1`, TypeScript `5.9.3`, Node.js `22 LTS` (`v22.23.5`), Bootstrap `5.3.9`, Bootstrap Icons `1.13.2` | Syarat runtime `>=22.0.0`; interaksi UI dikelola via React state |
| **2. Backend & DB** | Server, DB, ORM, Adapter, Migration, Validation | Next.js `15.5.29` (Modular Monolith), MySQL `8.4 LTS` (`8.4.13`), Prisma `7.10.1`, `@prisma/adapter-mariadb@7.10.1`, Prisma Migrate `7.x`, Zod `4.6.7` (`^4.5.4`) | Dev lokal non-TLS butuh `?allowPublicKeyRetrieval=true` (cold-start `caching_sha2_password`); produksi wajib TLS |
| **3. Auth & Authz** | Auth, Login, Session, Hash, Authz, Roles | Better Auth `1.7.29`, plugin `username()`, Stateful Session (`auth_sessions`, `auth_accounts`, `auth_verifications`), `bcryptjs` `3.0.3` (`$2y$12$` legacy & `$2b$12$` baru), Role Guard + Policy Layer (`mahasiswa`, `guru_dosen`, `admin`) | `advanced.database.generateId: "serial"` + Prisma `User.id @map("id_user")` (`BIGINT UNSIGNED`) |
| **4. Background & Cache** | Cache, Queue, Scheduler, OS Cron | Redis `8` (`8.0.6`, `noeviction`), BullMQ `6.7.10` (`ioredis` `6.1.0`), BullMQ Job Scheduler (`upsertJobScheduler`), Linux Cron | `ioredis` Worker wajib `maxRetriesPerRequest: null` |
| **5. Testing & QA** | Unit, Integration, E2E, Types, Lint | Vitest `5.1.2` (Unit & Integration), Playwright `1.65.1` + `@axe-core/playwright`, TypeScript `5.9.3`, ESLint `9.39.5` | Database uji MySQL 8.4 & Redis 8 terpisah |

## 3. High-level architecture

```mermaid
flowchart TB
    B[Modern Browser: Chrome / Firefox / Safari]
    N[Nginx + HTTPS]
    NX[Next.js App Server: App Router + REST API]
    MW[Auth & Role Guard / Origin Check / Rate Limiter]
    Z[Zod Validation + Server Policy Layer]
    MOD[Domain Modules & Services]
    PR[Prisma ORM]
    DB[(MySQL 8.4)]
    RD[(Redis)]
    CRON[Cron + BullMQ Job Scheduler]
    WRK[BullMQ Worker Process]

    B --> N --> NX
    NX --> MW --> Z --> MOD --> PR --> DB
    MOD -->|Enqueue async jobs| RD
    CRON -->|Schedule every 15m & daily 02:00 WIB| RD
    RD --> WRK --> MOD
```

Browser requests never connect directly to MySQL or Redis. Both MySQL and Redis listen only on localhost/private interface.

## 4. Application structure (Modular Monolith)

```text
src/
├── app/                          # Next.js App Router
│   ├── layout.tsx                # Root layout (theme cookie SSR)
│   ├── (auth)/                   # Public guest pages (/login, /register)
│   ├── (authenticated)/          # AppShell protected pages
│   │   ├── account/
│   │   ├── notifications/
│   │   ├── mahasiswa/
│   │   ├── guru-dosen/
│   │   └── admin/
│   └── api/                      # Next.js REST API Route Handlers
│       ├── health/route.ts
│       ├── auth/
│       ├── account/
│       ├── notifications/
│       ├── mahasiswa/
│       ├── guru-dosen/
│       └── admin/
├── components/                   # Shared React UI components
│   ├── layout/                   # AppShell, GuestLayout, SidebarNav, MobileBottomNav
│   ├── navigation/               # ThemeToggle, LogoutButton
│   ├── dashboard/                # DashboardSummaryGrid, StudentDashboardWorkspace
│   ├── integrations/             # StudyPlannerClient
│   ├── forms/                    # Login, Register, UpdatePassword, AppearanceForm
│   ├── data-display/             # StatusBadge
│   ├── feedback/                 # EmptyState, TemporaryPasswordAlert, IssuedTempPasswordBanner
│   ├── overlays/                 # ConfirmModal
│   └── {student,lecturer,admin,courses,notifications}/
├── modules/                      # Domain-driven Modular Monolith boundaries
│   ├── auth/                     # Session & JWT verification, Role Guards, Auth Schemas
│   ├── accounts/                 # Registration, Lecturer provisioning, Archive/Restore, TempPassword
│   ├── courses/
│   ├── enrollments/
│   ├── personal-tasks/
│   ├── academic-tasks/           # Definitions, distribution, progress, corrections
│   ├── study-activities/
│   ├── dashboard/                # Batched anti-N+1 role dashboards (Unified Split Focus)
│   ├── integrations/             # Nager.Date Holiday Client (Redis 24h cache) + Expert Engine (R1-R6)
│   └── notifications/
│       ├── schemas.ts            # Zod input schemas
│       ├── policy.ts             # Resource-level authorization policies
│       ├── service.ts            # Business logic & prisma.$transaction
│       └── types.ts              # TypeScript DTOs & domain types
├── jobs/                         # BullMQ queues, job schedulers, and worker entrypoints
│   ├── connection.ts             # Redis connection config (IORedis)
│   ├── queues.ts                 # Queue definitions (notifications)
│   ├── scheduler.ts              # Cron / BullMQ upsertJobScheduler registration
│   └── worker.ts                 # Standalone BullMQ Worker process
├── lib/                          # Cross-cutting utilities
│   ├── prisma.ts                 # Singleton PrismaClient
│   ├── redis.ts                  # Singleton Redis client
│   ├── session.ts                # HTTP-only session cookie & server verification
│   ├── password.ts               # bcrypt/argon2 hash & verify
│   ├── timezone.ts               # UTC storage <-> Asia/Jakarta display helpers
│   ├── rate-limit.ts             # Login & sensitive route rate limiter (Redis-backed)
│   ├── serializer.ts             # BigInt-safe JSON response serializer
│   └── errors.ts                 # Domain errors (Validation, Forbidden, NotFound, Conflict)
└── styles/                       # globals.css, tokens.css, layout.css, components.css
prisma/
├── schema.prisma
├── migrations/
└── seed.ts
tests/
├── unit/
├── integration/
└── e2e/
```

## 5. Request lifecycle

1. Browser sends HTTPS request to Nginx.
2. Nginx serves static assets or proxies request to the Next.js Node.js server.
3. For Page requests (App Router), Server Components / Next.js Middleware check session validity, active account state (`is_active`), forced password rotation (`must_change_password`), and role access.
4. For API requests (`/api/...`), Route Handler:
   - verifies Origin/CSRF for state-changing HTTP methods (`POST`, `PUT`, `PATCH`, `DELETE`);
   - verifies authenticated session and active user status (`401` if invalid/inactive);
   - checks role guard (`403` if wrong role);
   - parses & validates request payload with **Zod** (`422` on validation failure);
   - resolves target resource and executes the module's **Policy** function (`404` for another user's resource per `REC-12`, `403` for disallowed state/role action);
   - calls the module's **Service** inside `prisma.$transaction` (enforcing `row_version` where applicable, returning `409` on conflict);
   - serializes DTO (`BigInt`-safe) and returns JSON response.

## 6. Authentication and sessions (Better Auth `1.7.29`)

- Username + password login via **Better Auth `1.7.29`** (`username()` plugin) melalui `/api/auth/[...all]` (serta `/api/auth/register` untuk registrasi atomik `User` + `Account` + `Mahasiswa`).
- Stateful database session disimpan pada tabel `auth_sessions` (`Session`) beserta tabel pendamping `auth_accounts` (`Account`, `providerId = 'credential'`) dan `auth_verifications` (`Verification`), menggunakan `HttpOnly`, `Secure` (production), `SameSite=Lax` cookie, `advanced.database.generateId: "serial"`, serta pemetaan Prisma `User.id @map("id_user")` (`BIGINT UNSIGNED`).
- Password hashing/verifikasi menggunakan **`bcryptjs 3.0.3`** (`emailAndPassword.password: { hash, verify }`): memverifikasi hash bcrypt `$2y$12$` legacy secara langsung dan menerbitkan hash `$2b$12$` (cost factor `12`) untuk password baru (`SRS-AUTH-011`).
- Rate limiting on login (5 attempts per minute per `username|ip`, backed by Redis).
- Session rotation on login and full server-side session destruction on logout.
- Deactivated users (`is_active = false`) cannot create sessions and existing sessions are immediately rejected.
- Admin-issued temporary password workflow: 72-hour TTL, `must_change_password = true`, all protected pages/APIs except `/account/password`, `/api/account/password`, and `/api/auth/logout` are blocked until password is rotated (`PRD-TBD-016`).
- Initial Admin provisioning via protected TypeScript CLI script (`npm run admin:create`) during deployment; never public registration.

## 7. Authorization

Two-layer server-side enforcement (`ARCH-011`):
1. **Route/Role Guard**: Verifies authenticated user has allowed `Role` (`mahasiswa`, `guru_dosen`, `admin`) → returns `403` if disallowed.
2. **Resource Policy Modules (`src/modules/*/policy.ts`) & Prisma Query Scoping**:
   - `personalTaskPolicy`: owner Mahasiswa only (`404` for other students).
   - `academicTaskPolicy`: create/edit/close only for assigned lecturer (`mata_kuliah.guru_dosen_id`); read-only for enrolled Mahasiswa with progress; read-only for Admin.
   - `academicProgressPolicy`: Mahasiswa updates own progress only when `!is_closed && !is_archived`; assigned lecturer may correct even after `is_closed` (unless `is_archived`), recording `id_user_diubah_oleh`; Admin read-only.
   - `coursePolicy`: Admin manages all; Guru/Dosen updates `nama_mata_kuliah` only for assigned courses; Mahasiswa views enrolled courses (`Terdaftar`).
   - `enrollmentPolicy`: Admin manages all; Mahasiswa views own enrollments; Guru/Dosen views enrollments in assigned courses.
   - `accountPolicy` (`Mahasiswa` & `GuruDosen`): Admin manages profile `nama_lengkap`, status, archive/restore; self views own account.
   - `studyActivityPolicy`: owner Mahasiswa only; Guru/Dosen and Admin have zero access (`404`/`403`).
   - `notificationPolicy`: recipient `id_user` only; Admin cannot inspect other users' notifications.

## 8. Business services (Domain Modules)

Each domain module encapsulates business invariants and Prisma transactions:
- `auth` & `accounts`: `RegistrationService`, `LecturerAccountService`, `TemporaryPasswordService`, `AccountArchiveService`.
- `courses` & `enrollments`: `CourseService`, `EnrollmentService`.
- `personal-tasks`: `PersonalTaskService`.
- `academic-tasks`: `AcademicTaskService` (definition CRUD, idempotent distribution on creation & late enrollment, progress updates & lecturer correction).
- `study-activities`: `StudyActivityService`.
- `notifications`: `NotificationService` (recipient filtering, dedup key generation, `createMany({ skipDuplicates: true })`, H-1 deadline & 60-minute study reminder queries, 90-day retention cleanup).

## 9. Background jobs, queues, and scheduler (BullMQ `6.7.10` + Redis `8` + Linux Cron)

- **Queue Engine**: **BullMQ `6.7.10`** menggunakan **`ioredis 6.1.0`** (`maxRetriesPerRequest: null` untuk `Worker` & `QueueEvents`) di atas **Redis `8.0.6`** (`maxmemory-policy: noeviction`) pada `src/jobs/queues.ts` dan `src/jobs/worker.ts`.
- **Scheduler**: **Linux Cron + BullMQ Job Scheduler** (`upsertJobScheduler`):
  1. `notifications:dispatch` — runs every **15 minutes** (`*/15 * * * *`):
     - scans open, non-archived academic tasks with deadline H-1 (`Asia/Jakarta` calendar day + 1, converted to UTC range) for unfinished student progress;
     - scans planned (`Direncanakan`), non-archived study activities starting within the next 60 minutes;
     - creates deduplicated in-app notifications (`(id_user, dedup_key)`) only for active, non-archived recipients.
  2. `notifications:cleanup` — runs **daily at 02:00 WIB (`Asia/Jakarta`)**:
     - deletes notifications older than 90 days in a Prisma transaction.
  3. **Async distribution/notification queue jobs**:
     - Academic task assignment notifications can be executed reliably via BullMQ job with idempotent `dedup_key` protection, retry with exponential backoff, and dead-letter logging on failure.
- Email and browser push remain out of scope for MVP.

## 10. Concurrency and integrity

- `prisma.$transaction` for all multi-step business operations.
- Composite unique constraints + `createMany({ skipDuplicates: true })` for distribution, enrollment, and notification deduplication.
- Optimistic locking (`row_version`) via `updateMany({ where: { id, row_version }, data: { ..., row_version: { increment: 1 } } })` returning `409 Conflict` when `count === 0`.

## 11. Deployment architecture (Single OCI VM)

One OCI VM (Ubuntu Server ARM64/x86_64) contains:
- **Nginx**: Reverse proxy, TLS/HTTPS termination, HTTP→HTTPS redirect, security headers.
- **Node.js Runtime** (managed by `systemd` or `PM2`):
  - `nextjs-web`: Next.js production server (`next start`).
  - `bullmq-worker`: Standalone worker & BullMQ Job Scheduler process (`node dist/jobs/worker.js`).
- **Redis**: Bound to `127.0.0.1:6379` (password-protected) for BullMQ queues, rate limiting, and session store.
- **MySQL 8.4 LTS**: Bound to `127.0.0.1:3306` (`db_manajemen_akademik`).
- **System Cron / BullMQ Scheduler**: Triggers/maintains recurring notification dispatch & cleanup jobs.

```mermaid
flowchart TB
    INTERNET[Internet]
    FW[OCI Security Rules / UFW Firewall]
    N[Nginx :443 HTTPS]
    NX[Node.js: Next.js Server :3000]
    WRK[Node.js: BullMQ Worker + Job Scheduler]
    RD[(Redis 127.0.0.1:6379)]
    DB[(MySQL 8.4 127.0.0.1:3306)]
    BACKUP[Encrypted off-VM backup target]

    INTERNET --> FW --> N --> NX
    NX --> DB
    NX --> RD
    WRK <--> RD
    WRK --> DB
    DB --> BACKUP
```

Security & operations:
- Expose only ports `80`/`443` (and restricted SSH). MySQL and Redis must never be publicly reachable.
- Store secrets (`.env`, `SESSION_SECRET`, `DATABASE_URL`, `REDIS_URL`) outside version control.
- Structured JSON logging (`src/lib/logger.ts`) with strict secret/password/token redaction.
- Off-VM scheduled MySQL backups (`scripts/db-backup.sh` with SHA-256 verification) and tested restore/rollback runbook (`scripts/db-restore.sh`).

---

## 12. Pemodelan UML & Alur Proses Sistem (SDLC Stage 3 Deliverables)

Bagian ini memetakan perilaku fungsional dari Tahap 1 (`01_PRD.md`, `02_SRS.md`) dan antarmuka Tahap 2 (`03_UI_UX_SPECIFICATION.md`) ke dalam diagram teknis **Use Case**, **Swimlane Activity / Flowchart**, dan **Sequence Diagram** sebelum diteruskan ke skema basis data Tahap 4 (`06_DATABASE_DESIGN.md`) serta kontrak API (`08_API_SPECIFICATION.md` & `docs/openapi.yaml`).

### 12.1 Use Case Diagram (Pemetaan Aktor & Hak Akses Fitur)

```mermaid
flowchart LR
    VIS["Actor: Visitor"]
    MHS["Actor: Mahasiswa"]
    DSN["Actor: Guru / Dosen"]
    ADM["Actor: Administrator"]
    EXT["External System: Nager.Date Holiday API"]
    SCH["Background Actor: Cron & BullMQ Worker"]

    subgraph SYS["System Boundary: Aplikasi Manajemen Tugas dan Belajar Mahasiswa"]
        UC_REG(["UC-01: Registrasi Mandiri Mahasiswa"])
        UC_LOGIN(["UC-02: Login Session Cookie / JWT Bearer"])
        UC_ACC(["UC-03: Kelola Profil, Rotasi Password & Sinkronisasi Tema"])
        UC_NOTIF(["UC-04: Baca & Tandai Notifikasi Milik Sendiri"])

        UC_PTASK(["UC-05: CRUD & Soft-Archive Tugas Personal (Privat)"])
        UC_APROG(["UC-06: Lihat Tugas Akademik & Update Progres Sendiri"])
        UC_STUDY(["UC-07: CRUD & Riwayat Aktivitas Belajar (Privat)"])
        UC_PLAN(["UC-08: Evaluasi Study Planner & Sistem Pakar R1-R6"])
        UC_MCOURSE(["UC-09: Lihat Mata Kuliah Terdaftar"])

        UC_DCOURSE(["UC-10: Ubah Nama MK Diampu & Lihat Rekap Progres MK"])
        UC_ATASK(["UC-11: Buat, Edit & Tutup Tugas Akademik + Distribusi Idempotent"])
        UC_DCORR(["UC-12: Monitoring & Koreksi Progres Mahasiswa + Audit Aktor"])

        UC_UADM(["UC-13: Kelola Akun, Temp Password 72j, Arsip & Restore Mhs/Dosen"])
        UC_CADM(["UC-14: Kelola Master Mata Kuliah & Dosen Pengampu"])
        UC_ENR(["UC-15: Kelola Enrollment KRS & Distribusi Tugas Susulan"])
        UC_MON(["UC-16: Monitoring Tugas Akademik & Progres (Strict Read-Only)"])

        UC_REMIND(["UC-17: Dispatch Pengingat H-1 & H-60m + Cleanup 90 Hari"])
    end

    VIS --> UC_REG
    VIS --> UC_LOGIN

    MHS --> UC_LOGIN
    MHS --> UC_ACC
    MHS --> UC_NOTIF
    MHS --> UC_PTASK
    MHS --> UC_APROG
    MHS --> UC_STUDY
    MHS --> UC_PLAN
    MHS --> UC_MCOURSE
    UC_PLAN -->|"HTTPS GET + Redis 24h Cache"| EXT

    DSN --> UC_LOGIN
    DSN --> UC_ACC
    DSN --> UC_NOTIF
    DSN --> UC_DCOURSE
    DSN --> UC_ATASK
    DSN --> UC_DCORR

    ADM --> UC_LOGIN
    ADM --> UC_ACC
    ADM --> UC_NOTIF
    ADM --> UC_UADM
    ADM --> UC_CADM
    ADM --> UC_ENR
    ADM --> UC_MON

    SCH --> UC_REMIND
```

### 12.2 Flowchart / Swimlane Activity Diagrams (Logika Bisnis & Percabangan)

#### A. Alur Distribusi Tugas Akademik, *Late Enrollment*, Pembaruan Progres & Koreksi Dosen

```mermaid
flowchart TD
    subgraph L_DSN["Swimlane: Guru / Dosen"]
        D1(["Mulai: Buat Tugas Akademik pada MK Diampu"])
        D2["Kirim POST /api/guru-dosen/academic-tasks"]
        D_CLOSE["Tutup Tugas (PATCH .../close -> is_closed = true)"]
        D_CORR["Koreksi Progres Mahasiswa (PATCH /api/guru-dosen/progress/:id)"]
    end

    subgraph L_SYS["Swimlane: Backend Service & Prisma Transaction"]
        S_POL{"Dosen pengampu MK aktif?"}
        S_DENY403(["Tolak 403 Forbidden"])
        S_TX1["prisma.$transaction: Simpan 1 baris definisi tugas (task_type=academic)"]
        S_DIST["Cari enrollment status=Terdaftar & mahasiswa.is_archived=false"]
        S_BATCH["createMany progres (Belum Dikerjakan, skipDuplicates=true) + Enqueue Notifikasi"]
        S_LATE{"Tugas terbuka & belum diarsipkan?"}
        S_LATE_SKIP(["Tidak membuat progres susulan"])
        S_LOCK{"Cek is_archived & is_closed"}
        S_LOCK_ERR(["Tolak 403/422: Tugas sudah ditutup/diarsipkan"])
        S_VER{"Cek row_version cocok?"}
        S_CONFLICT(["Tolak 409 Conflict: Data berubah di sesi lain"])
        S_SAVE(["Update status + increment row_version + catat id_user_diubah_oleh"])
    end

    subgraph L_ADM["Swimlane: Administrator"]
        A_ENR["POST /api/admin/enrollments (Enrollment Terdaftar / Reaktivasi)"]
    end

    subgraph L_MHS["Swimlane: Mahasiswa"]
        M_VIEW["Lihat Tugas di Unified Dashboard & Halaman Progres"]
        M_UPD["PATCH /api/mahasiswa/academic-tasks/:id/progress"]
    end

    D1 --> D2 --> S_POL
    S_POL -->|"Tidak"| S_DENY403
    S_POL -->|"Ya"| S_TX1 --> S_DIST --> S_BATCH --> M_VIEW

    A_ENR --> S_LATE
    S_LATE -->|"Ya"| S_BATCH
    S_LATE -->|"Tidak (is_closed/is_archived)"| S_LATE_SKIP

    M_VIEW --> M_UPD --> S_LOCK
    S_LOCK -->|"is_archived=true ATAU (aktor=mahasiswa & is_closed=true)"| S_LOCK_ERR
    S_LOCK -->|"Valid"| S_VER

    D_CLOSE --> S_LOCK
    D_CORR --> S_LOCK

    S_VER -->|"Mismatch"| S_CONFLICT
    S_VER -->|"Cocok"| S_SAVE
```

#### B. Alur *Holiday-Aware Study Planner* & Inferensi Sistem Pakar (`R1–R6`)

```mermaid
flowchart TD
    START(["Mahasiswa membuka /mahasiswa/study-planner"]) --> REQ["GET /api/mahasiswa/study-recommendations?year=YYYY&days=N"]
    REQ --> AUTH{"Sesi valid, role=mahasiswa & Rate Limit <= 30/m?"}
    AUTH -->|"Gagal"| ERR_AUTH(["Return 401 / 403 / 429"])
    AUTH -->|"Lulus"| ZOD{"Validasi Zod (year 2000..2100, days 1..60)"}
    ZOD -->|"Tidak valid"| ERR_422(["Return 422 VALIDATION_ERROR"])
    ZOD -->|"Valid"| DB_LOAD["Query paralel MySQL: Tugas Personal + Progres Akademik + Aktivitas Belajar"]
    DB_LOAD --> CACHE{"Cek Redis Cache holidays:ID:YYYY"}
    CACHE -->|"Cache HIT (< 24 jam)"| RUN_EXP["Jalankan Mesin Inferensi Forward-Chaining (Aturan R1..R6)"]
    CACHE -->|"Cache MISS"| FETCH["HTTPS GET date.nager.at (Timeout 5000ms, SSRF-safe URL)"]
    FETCH --> UP_OK{"Respons 200 OK & Skema JSON Valid?"}
    UP_OK -->|"Ya"| SAVE_CACHE["Simpan ke Redis TTL 86400s (holidaySyncStatus = ok)"] --> RUN_EXP
    UP_OK -->|"Timeout / 5xx / Network Error"| DEGRADE["Aktifkan Graceful Degradation (holidaySyncStatus = degraded, holidays = [])"] --> RUN_EXP
    RUN_EXP --> SCORE["Hitung urgencyScore (0-100), Level, Durasi & Geser Tanggal Pra-Libur"]
    SCORE --> RESP(["Return 200 JSON Terurut -> Mahasiswa klik Jadwalkan ke AktivitasBelajar"])
```

### 12.3 Sequence Diagrams (Urutan Komunikasi Teknis Antar-Komponen)

#### Sequence 1: Autentikasi Login, Pemeriksaan Akun Aktif / Temporary Password & Rate Limiter

```mermaid
sequenceDiagram
    autonumber
    actor U as Browser / Mobile Client
    participant API as Next.js Route (/api/auth/login or /jwt/login)
    participant RL as Redis Rate Limiter
    participant Z as Zod Validator
    participant BA as Better Auth / JWT Service
    participant DB as MySQL 8.4 (Prisma)

    U->>API: POST credentials (username, password)
    API->>RL: checkLoginRateLimit(username + IP, max 5/60s)
    alt Melebihi batas percobaan
        RL-->>API: Blocked (retryAfter)
        API-->>U: 429 Too Many Requests
    else Dalam batas aman
        RL-->>API: Allowed
        API->>Z: validateWithZod(loginSchema)
        Z-->>API: Valid payload
        API->>DB: SELECT users, auth_accounts, mahasiswa/guru_dosen
        DB-->>API: User record + bcrypt hash ($2b$12$ / $2y$12$)
        API->>BA: verifyPassword() & check is_active + temporary_password_expires_at
        alt Password salah / akun nonaktif / temp password kedaluwarsa (>72j)
            BA-->>API: Auth failure
            API-->>U: 401 Unauthorized (pesan generik aman)
        else Kredensial valid
            BA->>DB: INSERT auth_sessions (atau simpan refresh jti di Redis)
            DB-->>BA: Session persisted
            BA-->>API: HttpOnly Cookie / Bearer {accessToken, refreshToken}
            API-->>U: 200 OK + { user, mustChangePassword }
        end
    end
```

#### Sequence 2: Pembuatan & Distribusi Tugas Akademik Dosen + Pengiriman Notifikasi BullMQ

```mermaid
sequenceDiagram
    autonumber
    actor DSN as Guru / Dosen
    participant API as POST /api/guru-dosen/academic-tasks
    participant G as Auth, Origin & Policy Guard
    participant SVC as AcademicTaskService
    participant DB as MySQL 8.4 (prisma.$transaction)
    participant Q as Redis 8 (BullMQ Queue)
    participant W as BullMQ Worker Process

    DSN->>API: Kirim payload tugas akademik (id_mata_kuliah, judul, deadline, prioritas)
    API->>G: assertValidOrigin() + requireRole(['guru_dosen'])
    G->>DB: Cek mata_kuliah.guru_dosen_id == session.guruDosenId & !is_archived
    DB-->>G: Authorized
    API->>SVC: createAcademicTask(actor, validatedInput)
    SVC->>DB: BEGIN TRANSACTION
    SVC->>DB: INSERT INTO tugas (task_type='academic', row_version=1)
    SVC->>DB: SELECT mahasiswa_mata_kuliah WHERE status='Terdaftar' AND mahasiswa.is_archived=false
    SVC->>DB: INSERT IGNORE tugas_akademik_progress (createMany skipDuplicates)
    SVC->>DB: INSERT IGNORE notifikasi (dedup_key = academic_task_assigned:id_tugas:id_mhs)
    SVC->>DB: COMMIT TRANSACTION
    DB-->>SVC: Tugas + jumlah penerima terdistribusi
    SVC->>Q: Enqueue async notification/audit job (idempotent)
    Q-->>W: Consume job & verify deduplicated delivery
    W->>DB: Persist/confirm notification state
    SVC-->>API: BigInt-serialized DTO
    API-->>DSN: 201 Created { data: task, distributedCount }
```

#### Sequence 3: Evaluasi *Study Planner* Mahasiswa (MySQL + Redis Cache + API Eksternal + Sistem Pakar)

```mermaid
sequenceDiagram
    autonumber
    actor MHS as Mahasiswa
    participant UI as StudyPlannerClient (/mahasiswa/study-planner)
    participant API as GET /api/mahasiswa/study-recommendations
    participant RD as Redis 8 (Rate Limit & 24h Holiday Cache)
    participant DB as MySQL 8.4 (Prisma)
    participant EXT as Nager.Date API (date.nager.at)
    participant EXP as Forward-Chaining Expert Engine (R1-R6)

    MHS->>UI: Pilih tahun & rentang hari libur
    UI->>API: Fetch rekomendasi (Cookie / Bearer JWT)
    API->>RD: checkApiRateLimit(userId, 30 req/60s)
    RD-->>API: Allowed
    par Ambil beban akademik internal & data kalender libur
        API->>DB: Query paralel tugas personal, progres akademik & aktivitas belajar
        DB-->>API: Active tasks & planned study sessions
    and Cek cache kalender libur nasional
        API->>RD: GET holidays:ID:{year}
        alt Cache Miss
            RD-->>API: null
            API->>EXT: HTTPS GET /api/v3/PublicHolidays/{year}/ID (5s timeout)
            alt Upstream 200 OK
                EXT-->>API: Daftar hari libur nasional ID
                API->>RD: SETEX holidays:ID:{year} 86400 payload
            else Upstream Error / Timeout
                EXT-->>API: Timeout / 5xx
                Note over API: Graceful degradation (holidaySyncStatus = 'degraded')
            end
        else Cache Hit
            RD-->>API: Cached holidays JSON
        end
    end
    API->>EXP: evaluateStudyRecommendations(tasks, studySessions, holidays)
    EXP-->>API: Daftar rekomendasi terurut (urgencyScore 0..100, aturan R1..R6, tanggal saran)
    API-->>UI: 200 OK { summary, upcomingHolidays, recommendations }
    UI-->>MHS: Render kartu prioritas & tombol Jadwalkan Belajar
```
