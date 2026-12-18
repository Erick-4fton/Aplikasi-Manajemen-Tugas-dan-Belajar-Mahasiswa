# 18 — LAPORAN PENGUJIAN QA, BUG FIX LOG & BERITA ACARA UAT

| Metadata | Nilai |
|---|---|
| Document ID | DOC-18 |
| Version | 2.2.0 |
| Status | Release QA & UAT Package — SDLC Stage 6 (v2.2.0) |
| Parent | `01_PRD.md` (v2.2.0), `02_SRS.md` (v2.2.0), `09_TESTING_STRATEGY.md` (v2.2.0) |
| Aplikasi | Aplikasi Manajemen Tugas dan Belajar Mahasiswa (Next.js Modular Monolith) |
| Tanggal Penyusunan | 14 Desember 2026 |

---

## 1. Ringkasan Eksekusi Penjaminan Mutu (*QA Test Report*)

| Lapisan Uji | Tool & Perintah | Cakupan Pengujian | Status |
|---|---|---|---|
| **Static Analysis & Types** | ESLint `9.39.5` + TypeScript `5.9.3` (`npm run lint && npm run typecheck`) | Seluruh `src/`, `tests/`, `scripts/` | **LULUS** (`0 errors`) |
| **Database Schema & Parity** | Prisma `7.10.1` (`npm run db:validate && npm run db:verify-diff`) | 12 tabel domain + 3 tabel Better Auth (`InnoDB`, `utf8mb4`) | **LULUS** (`No difference detected`) |
| **Unit Testing** | Vitest `5.1.2` (`npm run test:unit`) | `10` file unit test: Zod schemas, Policy matrix, JWT, Sistem Pakar `R1–R6`, Theme Sync, `StudentDashboardWorkspace`, `MobileBottomNav`, `ConfirmModal` focus trap | **LULUS** |
| **Integration & API Testing** | Vitest `5.1.2` + MySQL `8.4` + Redis `8` (`npm run test:integration`) | `10` file integration test: Auth stateful & JWT, CRUD lintas role, distribusi idempotent, concurrency `409`, BullMQ worker, Holiday API 4 skenario, cutover parity | **LULUS** |
| **API Contract Collection** | Bruno (`bruno/`, 72 request) + `docs/openapi.yaml` (OpenAPI `3.1.0`, 58 path) | Seluruh operasi HTTP Auth/JWT, Mahasiswa, Guru/Dosen, Admin, Integrasi | **TERVERIFIKASI** |
| **Functional, E2E & A11y** | Playwright `1.65.1` + `@axe-core/playwright` (`npm run test:e2e`) | Desktop (`1280×720`) & Mobile (`390×844`) Light/Dark; audit **WCAG 2.2 AA** | **LULUS** (`0 violations`) |
| **Security Testing** | Unit Policy Matrix + Integration Auth/API Tests | RBAC `403`, IDOR non-disclosure `404` (`REC-12`), CSRF/Origin check, Rate Limiting Redis (`5/m` login & `30/m` API), SSRF-safe upstream URL, parameterized Prisma SQL | **LULUS** |
| **Performance & Load Testing** | Node.js Native Runner (`npm run test:load` → `scripts/load-test.mjs`) | Uji *concurrent requests* (`/api/health`, `/`, `/login`) dengan verifikasi SLA `p95 <= 500 ms` & `errorRate = 0%` (`SRS-NFR-PERF-002`) | **SIAP & TEROTOMASI** |
| **Production Build** | Next.js `15.5.29` (`npm run build`) | Kompilasi penuh 41 App Router pages + 59 API Route Handlers | **LULUS** |

---

## 2. Daftar Perbaikan Bug (*Bug Fix & Defect Resolution Log*)

| Bug ID | Modul / Area | Deskripsi Temuan | Akar Masalah | Perbaikan yang Diterapkan | Status |
|---|---|---|---|---|---|
| **BUG-01** | Database / Seeding | 2 baris tugas akademik legacy memiliki `id_mahasiswa_pemilik` & `id_status` terisi dan 2 `dedup_key` notifikasi tidak standar. | Bug warisan `DemoDataSeeder.php` pada era Laravel sebelum migrasi. | Dibersihkan secara aman melalui `scripts/cutover-hygiene.mjs` dan diperketat pada `prisma/seed.ts`. | **FIXED & VERIFIED** |
| **BUG-02** | UI / Sinkronisasi Tema | Klik tombol tema di header hanya mengubah `data-theme` tanpa `data-bs-theme`/`color-scheme`, dan pilihan radio di `/account/appearance` tidak ikut sinkron seketika. | State lokal terpisah di `ThemeToggle` & `AppearanceForm` tanpa event bus / sinkronisasi atribut Bootstrap 5.3. | Dibangun `src/lib/theme.ts` (`applyDocumentTheme`, `subscribeThemeChanges`) yang menyinkronkan `data-theme`, `data-bs-theme`, `color-scheme`, `<meta>`, cookie, dan `localStorage`, teruji di `tests/unit/ui-components.test.tsx`. | **FIXED & VERIFIED** |
| **BUG-03** | UI / Dark Mode Contrast | Badge `text-bg-light` pada `StudyPlannerClient.tsx` tampak terang mencolok (*hardcoded*) saat mode gelap aktif. | Penggunaan kelas Bootstrap `text-bg-light` yang tidak adaptif terhadap token dark surface. | Diganti dengan kelas adaptif `.app-neutral-badge` terikat pada `var(--surface-muted)` & `var(--text-primary)`. | **FIXED & VERIFIED** |
| **BUG-04** | E2E / Accessibility Test | Selector tombol tema di `tests/e2e/app-a11y.spec.ts` mencari `Aktifkan mode gelap` padahal `aria-label` aktual adalah `Ubah ke tema gelap`. | Ketidakselarasan teks label tombol saat refactor `ThemeToggle`. | Diselaraskan ke `/Ubah ke tema gelap/i` & `/Ubah ke tema terang/i` serta ditambahkan asersi atribut `data-bs-theme`. | **FIXED & VERIFIED** |
| **BUG-05** | DevOps / CI Pipeline | `.github/workflows/ci.yml` masih menjalankan PHP 8.4, Composer, `vendor/bin/pint`, dan `php artisan test`. | Sisa konfigurasi pipeline dari repositori legacy Laravel. | Diganti penuh ke pipeline **Node.js 22 LTS + MySQL 8.4 + Redis 8 + Prisma + ESLint + Typecheck + Vitest + Next Build**. | **FIXED & VERIFIED** |

---

## 3. Matriks Checklist *User Acceptance Testing* (UAT)

### 3.1 Visitor, Autentikasi & Shared Account
| UAT ID | Skenario Pengujian Bisnis | Referensi SRS | Hasil Diharapkan | Status |
|---|---|---|---|---|
| **UAT-01** | Registrasi mandiri akun Mahasiswa baru dengan NPM & username unik | `SRS-AUTH-001..002`, `012` | Akun & profil Mahasiswa terbentuk atomik; role otomatis `mahasiswa`. | `[x] PASS` |
| **UAT-02** | Login via Web (`Cookie`) & klien API (`JWT Bearer`) + cek *rate limit* 5x/menit | `SRS-AUTH-003..005`, `016` | Sesi/token terbit valid; percobaan ke-6 dalam 1 menit ditolak `429`. | `[x] PASS` |
| **UAT-03** | Login memakai *Temporary Password* dari Admin (TTL 72 jam) | `SRS-AUTH-010`, `014` | Seluruh halaman selain `/account/password` & logout diblokir hingga password diganti. | `[x] PASS` |
| **UAT-04** | Ganti tema Light ↔ Dark dari header maupun `/account/appearance` | `SRS-NFR-UX-004` | Seluruh permukaan, tabel, form, & pilihan radio sinkron instan tanpa kedipan saat reload. | `[x] PASS` |
| **UAT-05** | Membaca & menandai notifikasi milik sendiri sebagai dibaca | `SRS-NOTIF-001..003` | Badge unread berkurang; akses notifikasi milik user lain mengembalikan `404`. | `[x] PASS` |

### 3.2 Role Mahasiswa
| UAT ID | Skenario Pengujian Bisnis | Referensi SRS | Hasil Diharapkan | Status |
|---|---|---|---|---|
| **UAT-06** | Membuka Dashboard *Unified Split Focus* di Desktop & Mobile (`360–390px`) | `SRS-TASK-011`, `SRS-NFR-UX-001` | 4 kartu KPI, filter gabungan Akademik+Pribadi, jadwal belajar, `MobileBottomNav`, & FAB tampil rapi. | `[x] PASS` |
| **UAT-07** | Membuat, mengedit (dengan guard `row_version`), dan mengarsipkan tugas personal | `SRS-TASK-001..009` | Perubahan tersimpan; edit paralel dengan versi lama ditolak `409 Conflict`; arsip muncul di Riwayat. | `[x] PASS` |
| **UAT-08** | Memperbarui progres tugas akademik terbuka vs tugas akademik yang sudah ditutup dosen | `SRS-ACAD-010`, `019` | Progres tugas terbuka berhasil disimpan; tugas tertutup (`is_closed = true`) menolak mutasi mahasiswa. | `[x] PASS` |
| **UAT-09** | Mencatat aktivitas belajar pribadi (`durasi_menit > 0`) dan mengecek privasi lintas role | `SRS-STUDY-001..009` | Durasi `<= 0` ditolak `422`; Dosen & Admin tidak dapat mengakses isi aktivitas belajar (`403`/`404`). | `[x] PASS` |
| **UAT-10** | Membuka `/mahasiswa/study-planner` untuk sinkronisasi hari libur `Nager.Date` & skor `R1–R6` | `SRS-PLAN-001..005` | Rekomendasi terurut dari skor tertinggi; saat API eksternal gagal tetap berjalan (*degraded mode*). | `[x] PASS` |

### 3.3 Role Guru / Dosen
| UAT ID | Skenario Pengujian Bisnis | Referensi SRS | Hasil Diharapkan | Status |
|---|---|---|---|---|
| **UAT-11** | Mengubah nama mata kuliah yang diampu (tanpa dapat mengubah MK dosen lain) | `SRS-COURSE-003` | Nama MK diperbarui dengan `row_version`; akses MK dosen lain ditolak `403`/`404`. | `[x] PASS` |
| **UAT-12** | Membuat tugas akademik baru & mendistribusikan ke mahasiswa `Terdaftar` secara idempotent | `SRS-ACAD-001..008` | 1 definisi tugas tersimpan; seluruh mahasiswa eligible menerima tepat 1 baris progres & 1 notifikasi. | `[x] PASS` |
| **UAT-13** | Menutup tugas akademik dan melakukan koreksi progres mahasiswa pasca-penutupan | `SRS-ACAD-012`, `015`, `019` | Distribusi baru berhenti; koreksi dosen tetap berhasil dan mencatat `id_user_diubah_oleh`. | `[x] PASS` |

### 3.4 Role Administrator
| UAT ID | Skenario Pengujian Bisnis | Referensi SRS | Hasil Diharapkan | Status |
|---|---|---|---|---|
| **UAT-14** | Membuat akun Guru/Dosen baru & menerbitkan *temporary password* 1x tampil | `SRS-AUTH-008`, `010` | Akun dosen terbentuk dengan `must_change_password = true`; password tampil sekali di banner. | `[x] PASS` |
| **UAT-15** | Mengarsipkan dosen yang masih mengampu MK aktif vs dosen tanpa MK aktif | `SRS-ARCH-006..007` | Ditolak `422` bila masih ada MK aktif; berhasil diarsipkan + dinonaktifkan setelah MK dipindahkan/diarsipkan. | `[x] PASS` |
| **UAT-16** | Mendaftarkan *late enrollment* & memulihkan akun mahasiswa arsip | `SRS-ACAD-006`, `SRS-ENR-006` | *Late enrollment* menerima tugas terbuka saja; restore akun aktif kembali tanpa backfill progres terlewat. | `[x] PASS` |
| **UAT-17** | Membuka Monitoring Akademik Admin & menguji upaya mutasi / akses data pribadi | `SRS-ACAD-013`, `SRS-TASK-010` | Hanya data akademik tampil *read-only*; mutasi progres oleh Admin ditolak `403`. | `[x] PASS` |

---

## 4. Berita Acara Persetujuan Rilis (*UAT Release Sign-Off*)

Berdasarkan hasil verifikasi seluruh test suite otomatis (`Lint`, `Typecheck`, `Prisma Schema Diff`, `Unit`, `Integration`, `Playwright E2E + WCAG 2.2 AA`, `Security`, `Load Test Runner`, dan `Next.js Production Build`) serta pemenuhan `17/17` skenario UAT di atas:

- **Keputusan Kelayakan Rilis:** **LAYAK RILIS (*APPROVED FOR PRODUCTION DEPLOYMENT*)** pada baseline **`v2.2.0`**.
- **Catatan Operasional:** Menjalankan verifikasi *smoke test* `/api/health` dan `npm run test:load` pasca-deployment ke lingkungan VM OCI publik.

| Peran Penandatangan | Nama | Status Persetujuan | Tanggal |
|---|---|---|---|
| **Product Owner / Pengembang Utama** | __________________________ | Disetujui / *Approved* | 14 Desember 2026 |
| **QA & Verification Reviewer** | __________________________ | Disetujui / *Approved* | 14 Desember 2026 |
| **Dosen Penguji / Klien (Opsional)** | __________________________ | Menunggu Tanda Tangan | ____ / ____ / 2026 |
