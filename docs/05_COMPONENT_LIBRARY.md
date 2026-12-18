# 05 — COMPONENT LIBRARY

| Metadata | Value |
|---|---|
| Document ID | DOC-05 |
| Version | 2.2.0 |
| Status | Approved & Synchronized Baseline — SDLC Stage 2 (v2.2.0) |
| UI stack | Next.js `15.5.29` (App Router) + React `19.3.1` + TypeScript `5.9.3` + Bootstrap `5.3.9` + Bootstrap Icons `1.13.2` |

## 1. Purpose and rules

Dokumen ini mendefinisikan komponen UI reusable berbasis **React + TypeScript**. Komponen hanya bertanggung jawab pada presentasi dan interaksi client; authorization dan business rules mutlak berada di server (API Route Handlers, Policy modules, Services, dan Prisma).

## 2. Component architecture

Struktur komponen pada arsitektur Next.js Modular Monolith:

```text
src/
├── app/
│   ├── layout.tsx                  # Root layout (SSR cookie theme -> data-theme, data-bs-theme, color-scheme)
│   ├── page.tsx                    # Public landing page dengan ringkasan peran
│   ├── (auth)/                     # Guest routes (/login, /register)
│   ├── (authenticated)/            # Protected AppShell routes (account, notifications, mahasiswa, guru-dosen, admin)
│   └── api/                        # Next.js REST API Route Handlers (Session + JWT)
└── components/
    ├── index.ts                    # Barrel exports komponen reusable
    ├── layout/                     # AppShell, GuestLayout, SidebarNav, MobileBottomNav
    ├── navigation/                 # ThemeToggle, LogoutButton
    ├── dashboard/                  # DashboardSummaryGrid, StudentDashboardWorkspace
    ├── integrations/               # StudyPlannerClient (Holiday API + Sistem Pakar R1-R6)
    ├── forms/                      # LoginForm, RegisterForm, UpdatePasswordForm, AppearanceForm
    ├── data-display/               # StatusBadge
    ├── feedback/                   # EmptyState, TemporaryPasswordAlert, IssuedTempPasswordBanner
    ├── overlays/                   # ConfirmModal (focus trap + Escape)
    ├── notifications/              # NotificationsInboxClient
    ├── courses/                    # LecturerCourseEditForm
    ├── student/                    # StudentTasksManager, PersonalTaskForm, PersonalTaskDetailActions, StudentStudyActivitiesManager, StudyActivityForm, StudyActivityDetailActions, StudentAcademicTaskProgressClient
    ├── lecturer/                   # LecturerAcademicTasksManager, AcademicTaskForm, LecturerAcademicTaskDetailActions, LecturerTaskProgressManager
    └── admin/                      # AdminStudentsManager, AdminStudentDetailClient, AdminLecturersManager, AdminLecturerDetailClient, AdminCoursesManager, AdminCourseEditForm, AdminEnrollmentsManager
```

### Batas Server Components vs Client Components
- **Server Components (default)**: Layout shell pengambil sesi/unread count, halaman daftar/detail read-only, rendering tabel awal dari query Prisma server-side.
- **Client Components (`'use client'`)**: Form interaktif (validasi client Zod + submit `fetch` ke `/api/...` + handling `row_version` `409`), `ConfirmModal`, `MobileNavOffcanvas`, `UserMenu` dropdown, `ThemeToggle`, `NotificationBell` & tombol mark-read.

## 3. Layout components

| Component | Responsibility | Variants/states |
|---|---|---|
| `AppShell` | Authenticated page frame (`header`, desktop `aside`, mobile drawer, `main`, `MobileBottomNav`) | Desktop sidebar, mobile drawer (`Escape` close), mobile bottom nav |
| `GuestLayout` | Public landing, login & registration frame | Landing, login, register |
| `SidebarNav` | Role-aware desktop & drawer navigation | Active route (`aria-current="page"`) |
| `MobileBottomNav` | 4-tab compact mobile/Android bottom navigation bar (`< 992px`) | Role-specific tabs (`mahasiswa`, `guru_dosen`, `admin`), active pill + `aria-current="page"` |
| `StudentDashboardWorkspace` | *Unified Split Focus* workspace untuk Mahasiswa | Interactive filter pills (`Semua`, `Akademik`, `Pribadi`) + rail jadwal belajar & pintasan Sistem Pakar |
| `StudyPlannerClient` | Antarmuka *Holiday-Aware Study Planner* & Sistem Pakar `R1–R6` | Live sync `Nager.Date`, mode degradasi warning banner, kartu skor urgensi `0–100` |

Navigation items disaring berdasarkan role sesi di server, tetapi API Route + Policy module tetap menjadi batas keamanan utama.

## 4. Navigation components

- `NavItem`: `label`, `icon`, `href` (`next/link`), `active` state.
- `SidebarGroup`: mengelompokkan menu utama dan menu akun.
- `MobileMenuButton`: membuka `MobileNavOffcanvas`.
- `Breadcrumbs`: lokasi halaman saat ini.
- `UserMenu`: dropdown profil akun, pengaturan tampilan, dan tombol logout (`POST /api/auth/logout`).
- `NotificationBell`: menampilkan badge jumlah notifikasi belum dibaca untuk pengguna aktif saat ini.
- `ThemeToggle`: toggle Light/Dark yang sinkron dengan atribut `data-theme` dan cookie `theme`.

Seluruh navigasi menggunakan `next/link` standar. Operasi mutasi menggunakan `fetch` ke endpoint REST API (`POST`, `PUT`, `PATCH`, `DELETE`) dengan proteksi session cookie dan verifikasi Origin/CSRF.

## 5. Form components

| Component | Required behavior |
|---|---|
| `TextField` | Label permanen (`htmlFor`), hint, inline error Zod (`aria-invalid`, `aria-describedby`), required indicator |
| `TextareaField` | Label permanen, deskripsi/materi, inline error |
| `PasswordField` | Masked input; tidak pernah mengembalikan nilai password yang dikirim |
| `SelectField` | Label eksplisit, opsi dari master data atau enum TypeScript |
| `DateTimeField` | Input tanggal/waktu konsisten dengan kebijakan konversi `Asia/Jakarta` ↔ UTC |
| `ErrorSummary` | Ringkasan error validasi di atas form dengan fokus otomatis dan tautan ke field terkait |
| `SubmitButton` | State loading (`disabled` + spinner/teks proses) untuk mencegah double submit |
| `SearchInput` | Query pencarian dan tombol clear |
| `RowVersionInput` | State/hidden value `row_version` untuk dikirim pada payload `PUT`/`PATCH` |

Seluruh form mempertahankan nilai input yang aman saat terjadi error validasi (`422`) atau konflik concurrency (`409`).

## 6. Data display components

| Component | Purpose |
|---|---|
| `PageHeader` | Judul halaman dan aksi utama |
| `SummaryCard` | Agregat ringkas sesuai role |
| `DataTable` | Tabel responsif (`.table-responsive` di dalam `.app-card`) dengan header semantik |
| `TaskCard` / `TaskRow` | Judul, badge tipe (`Tugas Pribadi` / `Tugas Akademik`), deadline WIB, prioritas/status |
| `StudyActivityCard` | Judul aktivitas, mata kuliah, waktu mulai, durasi menit, status |
| `CourseCard` | Kode mata kuliah, nama mata kuliah, nama dosen pengampu |
| `ProgressTable` | Progres per mahasiswa (atau rekap mata kuliah) |
| `StatusBadge` | Label teks + kelas warna semantik |
| `PriorityBadge` | `Rendah` / `Sedang` / `Tinggi` |
| `TaskTypeBadge` | `Tugas Pribadi` / `Tugas Akademik` |
| `EmptyState` | Informasi data kosong + tombol aksi yang relevan |
| `Pagination` | Navigasi halaman berbasis query URL (`?page=`) |
| `FilterBar` | Filter status, prioritas, tipe, pencarian, atau arsip |

Komponen monitoring Admin dilarang me-render atau menerima props data tugas personal maupun aktivitas belajar pribadi.

## 7. Feedback components

- `AlertBanner`: `success`, `info`, `warning`, `danger` (`role="status"` / `role="alert"`).
- `TemporaryPasswordAlert`: banner pengingat rotasi password sementara.
- `InlineValidationMessage`: pesan error per field.
- `LoadingSkeleton` / spinner: indikator saat fetching atau transisi mutasi.
- `EmptyState`: pesan informatif ketika data kosong.
- `ConflictBanner`: pesan khusus saat menerima `409 Conflict` (`row_version` stale) agar pengguna memuat ulang data terbaru tanpa kehilangan konteks.

## 8. Overlay components

- `ConfirmModal`: dialog konfirmasi React untuk arsip tugas/aktivitas/mata kuliah/akun, restore akun, penutupan tugas akademik, dan penerbitan temporary password. Wajib menerapkan *focus trap*, `role="dialog"`, `aria-modal="true"`, tutup dengan `Escape`, dan mengembalikan fokus ke tombol pemicu.
- `MobileNavOffcanvas`: drawer navigasi mobile yang aksesibel via keyboard.
- `AccessibleDropdown`: menu akun di header dengan navigasi keyboard.

## 9. Role-specific component rules

### Mahasiswa
- Aksi ubah/arsip tugas personal hanya muncul pada tugas personal milik sendiri.
- Definisi tugas akademik bersifat read-only.
- Editor progres hanya memanggil endpoint progres mahasiswa sendiri; dinonaktifkan dengan penjelasan bila tugas ditutup atau diarsipkan.
- Kontrol aktivitas belajar hanya untuk record milik sendiri.

### Guru/Dosen
- Kontrol mata kuliah hanya untuk mata kuliah yang diampu (hanya ubah nama mata kuliah).
- Kontrol buat/ubah/tutup tugas akademik hanya pada mata kuliah yang diampu.
- Tabel progres dan aksi koreksi hanya untuk mata kuliah yang diampu; terkunci bila tugas diarsipkan.

### Admin
- Kontrol manajemen akun dan enrollment mengikuti aturan bisnis Admin (hanya ubah `nama_lengkap`, arsip/restore dengan guard, transisi enrollment `REC-04`).
- Komponen monitoring akademik bersifat strictly read-only.
- Tidak ada komponen konten personal Mahasiswa yang dipasang pada layar Admin.

## 10. Component acceptance checklist (Verified Baseline `v2.2.0`)

- [x] Responsive pada mobile (`360–390px`), tablet (`768px`), dan desktop (`1280px+`).
- [x] Operasional penuh via keyboard (`ConfirmModal` focus trap & mobile drawer `Escape`).
- [x] Focus state terlihat (`:focus-visible`).
- [x] Kontras valid pada Light dan Dark theme tersinkronisasi (`0 violations` `@axe-core/playwright` WCAG 2.2 AA).
- [x] Loading, empty, error (`422`), conflict (`409`), degraded upstream, dan disabled states tertangani.
- [x] Label teks selalu menyertai warna semantik (`StatusBadge`, filter pills, active nav).
- [x] Tidak ada `dangerouslySetInnerHTML` pada input pengguna (auto-escaped oleh JSX).
- [x] Mutasi mengirim request ke REST API dengan session cookie / JWT & Origin/CSRF protection.
- [x] Otorisasi diuji di server (`Role Guard + Policy Layer`) terlepas dari visibilitas UI.
- [x] Tidak ada data sensitif atau password sementara yang bocor di client state setelah tampilan sekali pakai (`IssuedTempPasswordBanner`).
