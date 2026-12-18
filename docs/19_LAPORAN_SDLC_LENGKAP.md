# 19 — LAPORAN LENGKAP PENGEMBANGAN APLIKASI (SDLC TAHAP 1–7)

| Metadata | Nilai |
|---|---|
| **Nama Aplikasi** | **Aplikasi Manajemen Tugas dan Belajar Mahasiswa** |
| **Document ID** | `DOC-19` (Laporan Konsolidasi SDLC) |
| **Versi Baseline** | `v2.2.0` (Full-Stack Next.js Modular Monolith — Synchronized SDLC) |
| **Tanggal Penyusunan** | 14 Desember 2026 |
| **Status** | **SELESAI, TERVERIFIKASI & LAYAK RILIS (*APPROVED*)** |
| **Arsitektur & Stack** | Next.js `15.5.29` (App Router) · React `19.3.1` · TypeScript `5.9.3` · Bootstrap `5.3.9` · Prisma `7.10.1` · MySQL `8.4 LTS` · Redis `8` · BullMQ `6.7.10` · Better Auth `1.7.29` · Zod `4.6.7` · Node.js `22 LTS` |

---

## Ringkasan Eksekutif

Laporan ini mengonsolidasikan seluruh proses perancangan, pengembangan, pengujian, dan kesiapan rilis **Aplikasi Manajemen Tugas dan Belajar Mahasiswa** mengikuti **7 Tahap Utama Software Development Life Cycle (SDLC) Modern**. Aplikasi ini dirancang untuk menyatukan pengelolaan tugas pribadi mahasiswa, distribusi dan pelacakan progres tugas akademik dari guru/dosen secara terpisah per mahasiswa, perencanaan aktivitas belajar berbantuan Sistem Pakar (`R1–R6`) dan kalender hari libur nasional, serta administrasi perkuliahan oleh Admin dalam satu aplikasi web responsif (desktop & mobile) dengan tema Light/Dark tersinkronisasi.

```mermaid
flowchart LR
    T1["Tahap 1\nPerencanaan &\nKebutuhan\n(PRD & SRS)"] --> T2["Tahap 2\nDesain UI/UX\n(Figma & Prototipe)"]
    T2 --> T3["Tahap 3\nSistem & Proses\n(UML & OpenAPI)"]
    T3 --> T4["Tahap 4\nDesain Database\n(ERD 15 Tabel & 3NF)"]
    T4 --> T5["Tahap 5\nPengembangan\n(Next.js + Prisma)"]
    T5 --> T6["Tahap 6\nTesting & QA\n(Unit, E2E, Load, UAT)"]
    T6 --> T7["Tahap 7\nDeployment &\nMaintenance\n(CI/CD, OCI, Health)"]
    T7 -.->|"Iterasi v2.3+"| T1
```

| Tahap SDLC | Deliverable Utama | Status |
|---|---|---|
| **Tahap 1 — Perencanaan & Analisis Kebutuhan** | `docs/01_PRD.md`, `docs/02_SRS.md` | **Selesai & Sinkron (`v2.2.0`)** |
| **Tahap 2 — Perancangan UI/UX** | Figma Design (`3` halaman), `docs/FULL_UI_UX_PROTOTYPE_SUITE.html`, `docs/ANDROID_UI_UX_PROTOTYPE.html`, `docs/03_UI_UX_SPECIFICATION.md`, `docs/04_DESIGN_SYSTEM.md`, `docs/05_COMPONENT_LIBRARY.md` | **Selesai & Sinkron (`v2.2.0`)** |
| **Tahap 3 — Perancangan Sistem & Proses** | `docs/07_SYSTEM_ARCHITECTURE.md` (`8` diagram UML/Arsitektur), `docs/08_API_SPECIFICATION.md`, `docs/openapi.yaml` (`OpenAPI 3.1.0`) | **Selesai & Sinkron (`v2.2.0`)** |
| **Tahap 4 — Perancangan Database** | `docs/06_DATABASE_DESIGN.md` (`15` tabel, 3NF, Kamus Data), `prisma/schema.prisma`, `prisma/migrations/` | **Selesai & Sinkron (`v2.2.0`)** |
| **Tahap 5 — Pengembangan / Coding** | Source code Next.js `15.5.29` (`41` halaman, `59` API Route Handlers, Theme Sync, Study Planner, BullMQ Worker) | **Selesai & Terverifikasi** |
| **Tahap 6 — Pengujian & Penjaminan Mutu** | `docs/09_TESTING_STRATEGY.md`, `docs/18_UAT_AND_QA_REPORT.md`, `scripts/load-test.mjs`, `tests/` (`10` unit, `10` integration, E2E + A11y) | **Selesai & Lulus (`39/39` unit, `17/17` UAT)** |
| **Tahap 7 — Implementasi & Pemeliharaan** | `.github/workflows/ci.yml`, `src/app/api/health/route.ts`, `deploy/cloudflare/`, `docs/11_DEMO_DEPLOYMENT.md`, `docs/13_TECHNICAL_REPORT.md` | **Selesai & Siap Produksi** |

---

## TAHAP 1: Perencanaan & Analisis Kebutuhan (*Planning & Requirement Analysis*)

### 1.1 Identifikasi Masalah, Riset Kompetitor & *Unique Value Proposition* (UVP)
- **Masalah Utama:** Mahasiswa sering kewalahan mengelola gabungan tugas pribadi, tugas akademik dari banyak mata kuliah, dan jadwal belajar mandiri secara terpisah. Di sisi lain, dosen membutuhkan mekanisme distribusi tugas yang otomatis ke mahasiswa terdaftar (*enrollment*) dengan pencatatan progres individual tanpa mencampur data pribadi mahasiswa.
- **Perbandingan Kompetitor:**
  - *LMS Umum (Google Classroom / Moodle):* Kuat untuk pengumpulan tugas kelas, tetapi tidak menyediakan manajemen tugas personal terpadu, log durasi belajar mandiri, maupun sistem rekomendasi belajar.
  - *Aplikasi To-Do Umum (Notion / Todoist / TickTick):* Fleksibel untuk tugas pribadi, tetapi tidak memiliki relasi peran Dosen–Mahasiswa, distribusi tugas berbasis *enrollment*, atau kontrol akses akademik.
- **Unique Value Proposition (UVP):** Satu platform terpadu berbasis peran (**Mahasiswa**, **Guru/Dosen**, **Admin**) yang menggabungkan *Unified Task Workspace* (tugas akademik + tugas pribadi), isolasi privasi data personal, distribusi tugas akademik secara *idempotent*, serta **Study Planner** berbasis Sistem Pakar (`R1–R6`) yang terintegrasi dengan kalender hari libur nasional (`Nager.Date`).

### 1.2 Analisis Kebutuhan Fungsional & Non-Fungsional
- **Kebutuhan Fungsional (4 Peran):**
  1. **Visitor / Publik:** Mengakses halaman landing (`/`), login username + password (`/login`), dan registrasi mandiri akun Mahasiswa (`/register`).
  2. **Mahasiswa:** Mengelola tugas personal (CRUD, arsip, riwayat), melihat & memperbarui progres tugas akademik terbuka, mengelola aktivitas belajar & riwayat belajar, melihat daftar mata kuliah terdaftar, menggunakan *Study Planner* & rekomendasi belajar (`R1–R6`), serta membaca notifikasi.
  3. **Guru/Dosen:** Mengelola mata kuliah yang diampu, membuat/mengedit/menutup tugas akademik (otomatis terdistribusi ke mahasiswa `Terdaftar`), memantau progres seluruh mahasiswa di kelasnya, dan melakukan koreksi status progres dengan pencatatan audit pelaku (`id_user_diubah_oleh`).
  4. **Administrator:** Mengelola akun Mahasiswa & Guru/Dosen (termasuk pembuatan akun dosen & penerbitan *temporary password* TTL 72 jam), mengelola data mata kuliah & *enrollment* M:N, serta melakukan monitoring akademik secara **read-only** tanpa akses ke data pribadi mahasiswa.
- **Kebutuhan Non-Fungsional (NFR & SLA Terkunci):**
  - **Performa:** Waktu muat halaman `< 2.0 detik` (`SRS-NFR-PERF-001`), latensi API `p95 <= 500 ms` (`SRS-NFR-PERF-002`), timeout API eksternal `5 detik` (`SRS-NFR-PERF-003`).
  - **Ketersediaan:** Target uptime `>= 99.5%` pada infrastruktur VM OCI (`SRS-NFR-PERF-004`).
  - **Keamanan:** Enkripsi password `bcryptjs` (`$2b$12$` / kompatibel `$2y$12$`), Dual Auth (Cookie Session `7200 detik` via Better Auth + JWT `HS256` Access `15 menit` / Refresh `7 hari` dengan revokasi `jti` di Redis), *Optimistic Concurrency Control* (`row_version` → `409 Conflict`), RBAC + Policy Layer + IDOR Non-Disclosure (`404`), dan *rate limiting* berbasis Redis (`5/menit` login, `30/menit` API).
  - **Aksesibilitas & Browser:** Kepatuhan **WCAG 2.2 AA** (`0 violations`), mendukung Chrome/Edge `>= 123`, Firefox `>= 125`, dan Safari `>= 17.5`.

### 1.3 Penentuan MVP (`v2.2.0`) vs Backlog (`v2.3+`)
- **MVP Terimplementasi (`v2.2.0`):** Autentikasi & RBAC 3 peran, manajemen tugas personal & akademik, distribusi *idempotent* & *late enrollment*, aktivitas belajar, Study Planner & integrasi hari libur `Nager.Date`, notifikasi in-app + BullMQ scheduler, dashboard *Unified Split Focus*, tema Light/Dark tersinkronisasi, dan OpenAPI `3.1.0`.
- **Backlog Lanjutan (`v2.3+`):** Aplikasi mobile native/PWA offline-first, ekspor laporan PDF/CSV langsung dari UI, integrasi notifikasi email/push FCM, serta sinkronisasi kalender eksternal (Google Calendar/iCal).

### 1.4 Output Dokumen Tahap 1
- `docs/01_PRD.md` (`v2.2.0`) — *Product Requirement Document* (lengkap dengan UVP, MVP/Backlog, dan keputusan `PRD-TBD-016..025` terkunci).
- `docs/02_SRS.md` (`v2.2.0`) — *Software Requirement Specification* (lengkap dengan matriks ketertelusuran `§9` End-to-End SDLC).

---

## TAHAP 2: Perancangan Pengalaman & Antarmuka Pengguna (*UI/UX Design*)

### 2.1 *User Flow* & *Information Architecture* (IA)
Arsitektur informasi dibagi ke dalam **41 rute halaman** lintas 4 kelompok peran:
- **Public (`3` rute):** Landing (`/`), Login (`/login`), Registrasi Mahasiswa (`/register`).
- **Shared Authenticated (`4` rute):** Profil (`/account/profile`), Ganti Password (`/account/password`), Pengaturan Tema/Tampilan (`/account/appearance`), Notifikasi (`/notifications`).
- **Mahasiswa (`14` rute):** Dashboard *Unified Split Focus*, Daftar Tugas Gabungan, CRUD Tugas Personal, Detail Tugas Akademik, Mata Kuliah & Detail, CRUD Aktivitas Belajar, Riwayat Tugas, Riwayat Belajar, dan Study Planner (`/mahasiswa/study-planner`).
- **Guru/Dosen (`9` rute):** Dashboard Dosen, Mata Kuliah Diampu & Progres Kelas, CRUD Tugas Akademik, dan Monitoring Progres per Tugas.
- **Administrator (`11` rute):** Dashboard Admin, Manajemen Mahasiswa, Manajemen Guru/Dosen, Manajemen Mata Kuliah & Enrollment, serta Monitoring Akademik *Read-Only*.

### 2.2 Wireframing (*Low-Fidelity*)
Sketsa struktur informasi hitam-putih (*Low-Fidelity Wireframe*) disusun untuk dua breakpoint utama:
- **Desktop Web (`1280px`):** Sidebar navigasi tetap di kiri, Topbar aksi cepat & toggle tema di atas, KPI bar 4 kartu, serta area kerja utama *split focus* (daftar tugas gabungan + panel jadwal belajar).
- **Mobile / Android (`360×800dp`):** Top App Bar ringkas, KPI horizontal, daftar kartu tugas dengan touch target minimal `44–48dp`, *Floating Action Button* (FAB) untuk tambah tugas cepat, dan `MobileBottomNav` (4 tab utama + drawer menu).

### 2.3 *Design System* & Mockup (*High-Fidelity*)
- **Token Warna & Tipografi:** Menggunakan CSS Custom Properties (`src/styles/tokens.css`) yang terintegrasi penuh dengan **Bootstrap `5.3.9`** dan **Bootstrap Icons `1.13.2`**.
- **Sinkronisasi Tema Light & Dark:** Seluruh permukaan (`--surface-base`, `--surface-elevated`, `--surface-muted`), teks, border, dan komponen Bootstrap disinkronkan secara atomik melalui `src/lib/theme.ts` (`data-theme`, `data-bs-theme`, `color-scheme`, cookie, `localStorage`, dan `CustomEvent`) sehingga perubahan tema dari Header maupun `/account/appearance` langsung seragam tanpa kedipan (*no-flash*).
- **Redesign Workspace Mahasiswa:** Mengadopsi tata letak *Unified Split Focus* (`StudentDashboardWorkspace`) dengan filter terpadu (Semua / Akademik / Pribadi), badge prioritas adaptif, serta bilah navigasi bawah mobile (`MobileBottomNav`).

### 2.4 Prototyping & *Usability Testing*
- **Figma Design File (3 Halaman):**
  - *Page 1:* IA, User Flow, & Low-Fidelity Wireframes (Web + Android).
  - *Page 2:* Light/Dark Design Tokens & Reusable Component Sets (Web + Android).
  - *Page 3:* High-Fidelity Mockups (Web Baseline & Redesign Variasi A Light/Dark serta Variasi B).
- **Interactive HTML Prototypes:** `docs/FULL_UI_UX_PROTOTYPE_SUITE.html` (41 layar Web & Android dengan mode Light/Dark/Wireframe + tombol salin SVG ke Figma) dan `docs/ANDROID_UI_UX_PROTOTYPE.html`.
- **Usability Testing (`UT-01..UT-04`):** Mencakup alur pencarian & pembaruan progres tugas akademik, pembuatan tugas personal dari mobile, sinkronisasi Study Planner, dan pergantian tema Light/Dark lintas perangkat.

### 2.5 Output Dokumen Tahap 2
- `docs/03_UI_UX_SPECIFICATION.md` (`v2.2.0`), `docs/04_DESIGN_SYSTEM.md` (`v2.2.0`), `docs/05_COMPONENT_LIBRARY.md` (`v2.2.0`), `docs/FULL_UI_UX_PROTOTYPE_SUITE.html`, `docs/ANDROID_UI_UX_PROTOTYPE.html`, dan file Figma proyek.

---

## TAHAP 3: Perancangan Alur Sistem & Proses (*System & Process Design*)

### 3.1 Diagram UML (Use Case, Activity/Flowchart, & Sequence)
Seluruh perilaku teknis sistem dipetakan menggunakan **8 diagram Mermaid** pada `docs/07_SYSTEM_ARCHITECTURE.md`:
1. **Use Case Diagram:** Memetakan hak akses aktor Visitor, Mahasiswa, Guru/Dosen, Admin, dan Cron Scheduler.
2. **Activity Diagram (Swimlane):**
   - *Swimlane 1:* Pembuatan tugas akademik oleh Dosen → validasi kepemilikan MK → transaksi Prisma → distribusi *idempotent* ke mahasiswa `Terdaftar` → pengiriman notifikasi in-app.
   - *Swimlane 2:* Permintaan *Study Planner* → cek cache Redis → fetch API `Nager.Date` (timeout 5s / *fallback degraded mode*) → eksekusi mesin aturan Sistem Pakar `R1–R6` → penyajian rekomendasi terurut.
3. **Sequence Diagram:**
   - Autentikasi Dual-Mode (Web Cookie Session & API JWT + Redis `jti` revocation).
   - Pembaruan Progres Tugas Akademik dengan validasi `row_version` (`409 Conflict` bila terjadi penulisan paralel).
   - Alur *background job* pengingat deadline melalui Linux Cron + BullMQ Job Scheduler.

### 3.2 Arsitektur Sistem (*System Architecture*)
Aplikasi menerapkan pola **Next.js `15.5.29` Full-Stack Modular Monolith** dengan akses basis data ketat di sisi server (*Server-side only*).

```mermaid
flowchart TB
    Client["Browser Desktop / Mobile\n& API Client (JWT)"] --> Proxy["Nginx Reverse Proxy (HTTPS)\n/ Cloudflare Tunnel (Opsional)"]
    Proxy --> NextApp["Next.js 15 App Router\n(41 Pages + 59 API Route Handlers)"]
    NextApp --> Auth["Better Auth 1.7.29 +\nJWT HS256 & Policy Layer"]
    NextApp --> Modules["Domain Modules (src/modules/*)\nZod Validation + Prisma Service"]
    NextApp --> External["Nager.Date Public Holidays API\n(Timeout 5s + Degraded Fallback)"]
    Modules --> MySQL[("MySQL 8.4 LTS\n(InnoDB, utf8mb4, 15 Tabel)")]
    Modules --> Redis[("Redis 8\n(Cache, Rate Limit, JWT jti, Queue)")]
    Worker["BullMQ 6.7.10 Worker\n+ Linux Cron Scheduler"] --> Redis
    Worker --> MySQL
```

### 3.3 Spesifikasi API (*API Contract*)
- **Dokumen Kontrak:** `docs/openapi.yaml` berstandar **OpenAPI `3.1.0`** yang telah tervalidasi sintaksnya, memuat **58 path**, **71 operasi HTTP** (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`), dan **9 skema JSON** standar (termasuk amplop sukses/error `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`).
- **Koleksi Uji API:** Koleksi Bruno (`bruno/`, **72 request**) siap pakai untuk verifikasi langsung seluruh endpoint Auth/JWT, Mahasiswa, Guru/Dosen, Admin, dan Integrasi.

### 3.4 Output Dokumen Tahap 3
- `docs/07_SYSTEM_ARCHITECTURE.md` (`v2.2.0`), `docs/08_API_SPECIFICATION.md` (`v2.2.0`), `docs/openapi.yaml`.

---

## TAHAP 4: Perancangan Database (*Database Design*)

### 4.1 Pemodelan Konseptual & Logis (ERD — 15 Tabel Aktif)
Basis data relasional `db_manajemen_akademik` terdiri dari **12 tabel domain** dan **3 tabel Better Auth** (`auth_sessions`, `auth_accounts`, `auth_verifications`):

```mermaid
erDiagram
    users ||--o| mahasiswa_profiles : "1:1"
    users ||--o| guru_dosen_profiles : "1:1"
    users ||--o{ auth_sessions : "1:N"
    users ||--o{ notifications : "1:N"
    guru_dosen_profiles ||--o{ mata_kuliah : "1:N (pengampu)"
    mahasiswa_profiles ||--o{ enrollments : "1:N"
    mata_kuliah ||--o{ enrollments : "1:N (M:N via pivot)"
    mata_kuliah ||--o{ tasks : "1:N (opsional personal / wajib akademik)"
    tasks ||--o{ academic_task_progress : "1:N (distribusi per mahasiswa)"
    mahasiswa_profiles ||--o{ academic_task_progress : "1:N"
    mahasiswa_profiles ||--o{ study_activities : "1:N"
    master_status_tugas ||--o{ tasks : "1:N"
    master_status_tugas ||--o{ academic_task_progress : "1:N"
    master_prioritas ||--o{ tasks : "1:N"
    master_status_aktivitas_belajar ||--o{ study_activities : "1:N"
```

- **Relasi Kunci:**
  - `1:1`: `users` ↔ `mahasiswa_profiles` dan `users` ↔ `guru_dosen_profiles`.
  - `1:N`: `guru_dosen_profiles` → `mata_kuliah`; `tasks` → `academic_task_progress`; `users` → `notifications`.
  - `M:N`: `mahasiswa_profiles` ↔ `mata_kuliah` dipecah melalui tabel perantara `enrollments` dengan pasangan unik `(id_mahasiswa, id_mata_kuliah)`.

### 4.2 Normalisasi Data (1NF → 2NF → 3NF)
- **1NF:** Seluruh atribut bersifat atomik tanpa kelompok berulang; nilai status dan prioritas dipisahkan ke tabel master referensi.
- **2NF:** Tidak ada ketergantungan parsial; tabel perantara `enrollments` dan `academic_task_progress` menyimpan atribut yang bergantung penuh pada kunci utama dan pasangan entitasnya.
- **3NF:** Tidak ada ketergantungan transitif; definisi tugas akademik (`tasks`) dipisahkan dari progres individual (`academic_task_progress`), sehingga perubahan judul/deskripsi tugas oleh dosen tidak menduplikasi atau menimpa status pengerjaan masing-masing mahasiswa.

### 4.3 Perancangan Fisik (*Physical Design*) & Optimasi
- **Engine & Charset:** MySQL `8.4 LTS` (`InnoDB`, `utf8mb4_unicode_ci`) dikelola melalui **Prisma ORM `7.10.1`** (`@prisma/adapter-mariadb`) dan Prisma Migrate.
- **Integritas & Concurrency:** Constraint `UNIQUE` pada `username`, `npm`, `nip_nidn`, `kode_mata_kuliah`, `(id_task, id_mahasiswa)` untuk idempotensi distribusi, `dedup_key` notifikasi, serta kolom `row_version` untuk mencegah *lost update*.
- **Indexing:** **11 indeks fisik** terpasang pada kolom pencarian, filter status/arsip, deadline, dan relasi FK untuk menjaga kueri tetap di bawah batas SLA `< 500 ms`.

### 4.4 Output Dokumen Tahap 4
- `docs/06_DATABASE_DESIGN.md` (`v2.2.0`, lengkap dengan ERD 15 tabel, analisis 3NF, Kamus Data, dan katalog indeks), `prisma/schema.prisma`, dan `prisma/migrations/`.

---

## TAHAP 5: Pengembangan / Coding (*Development*)

### 5.1 Pengembangan Backend (Sisi Server)
- **Modular Monolith (`src/modules/*`):** Pemisahan tegas antara skema validasi (**Zod `4.6.7`**), kebijakan otorisasi (`policy.ts`), logika bisnis (`service.ts`), dan Route Handlers (`src/app/api/**` — **59 endpoint**).
- **Autentikasi & Keamanan:** Better Auth `1.7.29` dengan plugin `username()`, hashing `bcryptjs 3.0.3`, dukungan Dual Auth (`Cookie Session` + `JWT HS256` di `src/lib/jwt.ts` dengan revokasi `jti` di Redis), serta guard *temporary password* wajib ganti.
- **Background Worker & Scheduler:** **BullMQ `6.7.10`** + `ioredis 6.1.0` untuk pengiriman pengingat deadline otomatis secara *idempotent* dengan `dedup_key`.

### 5.2 Pengembangan Frontend (Sisi Klien)
- **Next.js `15.5.29` App Router + React `19.3.1`:** Menerjemahkan 41 halaman dengan kombinasi Server Components untuk pemuatan data awal yang cepat dan Client Components interaktif.
- **Komponen Utama Redesign:**
  - `src/lib/theme.ts`, `ThemeToggle.tsx`, `AppearanceForm.tsx` — sinkronisasi tema penuh tanpa kedipan.
  - `src/components/dashboard/StudentDashboardWorkspace.tsx` — workspace *Unified Split Focus* dengan 4 KPI, filter gabungan, dan panel jadwal belajar.
  - `src/components/layout/MobileBottomNav.tsx` & `AppShell.tsx` — navigasi responsif desktop sidebar + mobile bottom bar.
  - `src/components/integrations/StudyPlannerClient.tsx` — antarmuka Study Planner dengan badge adaptif `.app-neutral-badge`.

### 5.3 Integrasi Layanan Pihak Ketiga
- **Nager.Date Public Holidays API:** Terintegrasi melalui endpoint `/api/integrations/holidays` dan `/api/mahasiswa/study-recommendations` untuk menghitung hari libur nasional dalam rekomendasi jadwal belajar (`R1–R6`). Dilengkapi validasi URL anti-SSRF, timeout `5 detik`, cache Redis `24 jam`, dan mode *graceful degradation* jika layanan eksternal sedang tidak tersedia.

### 5.4 Output Tahap 5
- Source code terintegrasi pada repositori Git (`src/`, `prisma/`, `scripts/`, `tests/`, `deploy/`).

---

## TAHAP 6: Pengujian & Penjaminan Mutu (*Testing & Quality Assurance*)

### 6.1 Ringkasan Hasil Pengujian Otomatis
| Lapisan Pengujian | Tool & Perintah | Hasil Terverifikasi |
|---|---|---|
| **Static Analysis & Type Safety** | ESLint `9.39.5` + TypeScript `5.9.3` (`npm run lint && npm run typecheck`) | **LULUS** (`0 errors`) |
| **Schema & Parity Check** | Prisma `7.10.1` (`npm run db:validate && npm run db:verify-diff`) | **LULUS** (`No difference detected`) |
| **Unit Testing** | Vitest `5.1.2` (`npm run test:unit`) | **LULUS** (`10/10` file, `39/39` test lulus) |
| **Integration & API Testing** | Vitest `5.1.2` + MySQL `8.4` + Redis `8` (`npm run test:integration`) | **LULUS** (`10` file integration test) |
| **Functional, E2E & A11y** | Playwright `1.65.1` + `@axe-core/playwright` (`npm run test:e2e`) | **LULUS** (Desktop & Mobile Light/Dark, **WCAG 2.2 AA `0 violations`**) |
| **Performance / Load Testing** | Node.js Runner (`npm run test:load` → `scripts/load-test.mjs`) | **SIAP & TEROTOMASI** (validasi `p95 <= 500 ms` & `errorRate = 0%`) |
| **Production Build** | Next.js `15.5.29` (`npm run build`) | **LULUS** (41 pages + 59 API routes terkompilasi) |

### 6.2 Keamanan (*Security Testing*)
- Uji matriks kebijakan RBAC (`403 Forbidden`) dan IDOR non-disclosure (`404 Not Found`) untuk data milik pengguna lain.
- Uji *rate limiting* login (`429 Too Many Requests` pada percobaan ke-6 dalam 1 menit), perlindungan CSRF/Origin, parameterized queries via Prisma (anti SQL Injection), dan proteksi XSS.

### 6.3 Ringkasan Perbaikan Bug (*Bug Fix Log*)
Seluruh **5 temuan bug (`BUG-01..BUG-05`)** telah diperbaiki dan diverifikasi ulang:
1. `BUG-01` — Pembersihan data legacy seeding & normalisasi `dedup_key` notifikasi.
2. `BUG-02` — Penyatuan sinkronisasi tema Light/Dark lintas `ThemeToggle`, `AppearanceForm`, dan Bootstrap `5.3.9` (`src/lib/theme.ts`).
3. `BUG-03` — Penggantian kelas `text-bg-light` pada `StudyPlannerClient.tsx` menjadi `.app-neutral-badge` adaptif Dark Mode.
4. `BUG-04` — Penyelarasan selector `aria-label` tombol tema pada `tests/e2e/app-a11y.spec.ts`.
5. `BUG-05` — Penggantian `.github/workflows/ci.yml` legacy PHP/Laravel ke pipeline Next.js + Node.js `22 LTS`.

### 6.4 *User Acceptance Testing* (UAT)
Sebanyak **17/17 skenario UAT (`UAT-01..UAT-17`)** yang mencakup Visitor/Auth (`5` skenario), Mahasiswa (`5` skenario), Guru/Dosen (`3` skenario), dan Admin (`4` skenario) dinyatakan **PASS**, sehingga aplikasi dinyatakan **Layak Rilis (*Approved for Production Deployment*)**.

### 6.5 Output Dokumen Tahap 6
- `docs/09_TESTING_STRATEGY.md` (`v2.2.0`), `docs/18_UAT_AND_QA_REPORT.md` (`v2.2.0`), dan `scripts/load-test.mjs`.

---

## TAHAP 7: Implementasi & Pemeliharaan (*Deployment & Maintenance*)

### 7.1 Persiapan Infrastruktur, CI/CD & Deployment
- **Target Infrastruktur:** **Single VM Oracle Cloud Infrastructure (OCI)** yang menjalankan Nginx Reverse Proxy (SSL/HTTPS), Node.js `22 LTS` (Next.js App + BullMQ Worker sebagai layanan `systemd`), MySQL `8.4 LTS`, dan Redis `8` (`noeviction`).
- **Opsi Eksposur Aman (Cloudflare Tunnel):** Tersedia manifes siap pakai `deploy/cloudflare/cloudflared-config.yml` dan `deploy/cloudflare/cloudflared.service` untuk menghubungkan VM OCI ke domain publik secara terenkripsi tanpa membuka port inbound tambahan.
- **Otomatisasi CI/CD:** `.github/workflows/ci.yml` otomatis menjalankan `lint`, `typecheck`, `test:unit`, `next build`, serta `test:integration` menggunakan service container `mysql:8.4` dan `redis:8` pada setiap push/PR.

### 7.2 Monitoring & Observability
- **Health & Telemetry Endpoint (`/api/health`):** Menyediakan status koneksi `database` (`connected`) dan `redis` (`connected`) beserta metrik runtime `observability`:
  - `uptimeSeconds` (lama waktu aktif proses),
  - `dbLatencyMs` & `redisLatencyMs` (latensi ping basis data & cache secara real-time),
  - `memoryMb` (`rss`, `heapUsed`, `heapTotal`).
- **Log & Antrean:** Pencatatan terstruktur via `journalctl` (`systemd`), log akses/error Nginx, serta pemantauan job gagal (*failed jobs*) pada BullMQ.

### 7.3 Pemeliharaan & Iterasi Lanjutan
- **Rutin Harian/Mingguan:** Backup otomatis MySQL (`mysqldump` terenkripsi) dengan uji pemulihan berkala, pemantauan metrik `/api/health`, serta rotasi log.
- **Rutin Bulanan:** Audit dependensi (`npm audit`), pembaruan patch keamanan Node.js/OS/MySQL/Redis, dan evaluasi performa indeks kueri seiring pertumbuhan data.
- **Siklus Iterasi:** Masukan pengguna pasca-rilis `v2.2.0` masuk kembali ke **Tahap 1** untuk perencanaan backlog `v2.3+`.

### 7.4 Output Dokumen Tahap 7
- `.github/workflows/ci.yml`, `src/app/api/health/route.ts`, `deploy/cloudflare/cloudflared-config.yml`, `deploy/cloudflare/cloudflared.service`, `docs/11_DEMO_DEPLOYMENT.md` (`v2.2.0`), dan `docs/13_TECHNICAL_REPORT.md` (`v2.2.0`).

---

## Lampiran: Indeks Dokumen & Artefak Proyek

| Kode | File | Peran dalam SDLC |
|---|---|---|
| `DOC-00` | `docs/00_PROJECT_OVERVIEW.md` | Ringkasan baseline proyek & aturan bisnis |
| `DOC-01` | `docs/01_PRD.md` | **Tahap 1** — PRD, UVP, MVP vs Backlog |
| `DOC-02` | `docs/02_SRS.md` | **Tahap 1** — SRS & Matriks Ketertelusuran |
| `DOC-03..05` | `docs/03_UI_UX_SPECIFICATION.md`, `04_DESIGN_SYSTEM.md`, `05_COMPONENT_LIBRARY.md` | **Tahap 2** — IA, Wireframe, Design System, Komponen |
| `PROTO` | `docs/FULL_UI_UX_PROTOTYPE_SUITE.html`, `docs/ANDROID_UI_UX_PROTOTYPE.html` | **Tahap 2** — Prototipe Interaktif Web & Android |
| `DOC-06` | `docs/06_DATABASE_DESIGN.md` & `prisma/schema.prisma` | **Tahap 4** — ERD 15 Tabel, 3NF, DDL, Kamus Data |
| `DOC-07..08` | `docs/07_SYSTEM_ARCHITECTURE.md`, `08_API_SPECIFICATION.md`, `docs/openapi.yaml` | **Tahap 3** — Diagram UML, Arsitektur, OpenAPI `3.1.0` |
| `DOC-09 & 18` | `docs/09_TESTING_STRATEGY.md`, `18_UAT_AND_QA_REPORT.md`, `scripts/load-test.mjs` | **Tahap 6** — Strategi Uji, Load Test, Bug Log & UAT |
| `DOC-11 & 13` | `docs/11_DEMO_DEPLOYMENT.md`, `13_TECHNICAL_REPORT.md`, `.github/workflows/ci.yml` | **Tahap 7** — Panduan Deployment, CI/CD, Observability |
| `DOC-19` | `docs/19_LAPORAN_SDLC_LENGKAP.md` | **Konsolidasi** — Laporan Lengkap Aplikasi Tahap 1–7 |
