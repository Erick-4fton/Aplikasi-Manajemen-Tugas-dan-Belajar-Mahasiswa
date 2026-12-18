# 03 — UI/UX SPECIFICATION

| Metadata | Value |
|---|---|
| Document ID | DOC-03 |
| Version | 2.2.0 |
| Status | Approved & Synchronized Baseline — SDLC Stage 2 (v2.2.0) |
| Platform | Responsive Web (`1280px` Desktop) & Mobile/Android (`360×800dp` Portrait) |
| Parent | `01_PRD.md` (v2.2.0), `02_SRS.md` (v2.2.0) |
| UI framework | Next.js `15.5.29` (App Router) + React `19.3.1` + TypeScript `5.9.3` + Bootstrap `5.3.9` + Bootstrap Icons `1.13.2` |
| Figma Artifact (SDLC Stage 2) | https://www.figma.com/design/KlHWtFQTcJAfTvespXHU9g (Web & Android 360×800dp Low-Fi Wireframes, Design System & Android Component Kit Light/Dark, High-Fi Web Mockups) |
| Full Multi-Platform UI/UX Suite | `docs/FULL_UI_UX_PROTOTYPE_SUITE.html` (All 41 routes across Guest/Auth, Mahasiswa, Guru/Dosen, and Admin — Web 1280px + Android 360×800dp in Light, Synchronized Dark, & Wireframe + Editable SVG Copy-to-Figma) |
| Interactive Android Prototype | `docs/ANDROID_UI_UX_PROTOTYPE.html` (Dedicated 360×800dp Student Android Flow Prototype) |

## 1. Purpose

Dokumen ini menetapkan struktur navigasi, inventaris halaman, alur, dan perilaku antarmuka pada implementasi React & Next.js App Router. Hak akses selalu mengikuti PRD/SRS; keberadaan halaman atau komponen UI tidak otomatis memberi izin.

## 2. UX principles

1. Role-first navigation: menu menampilkan fungsi sesuai role dari sesi terverifikasi server.
2. Responsive by design: sidebar desktop berubah menjadi offcanvas/drawer React pada viewport kecil.
3. Clear status: label teks selalu menyertai warna status.
4. Progressive disclosure: detail kompleks ditampilkan saat diperlukan.
5. Consistent feedback: loading, success, error, empty, disabled, dan confirmation states.
6. Privacy by default: data personal tidak muncul pada layar dosen/Admin.
7. Accessible forms: label, hint, inline & summary validation, keyboard focus, dan error summary.

## 3. Information architecture

### 3.1 Visitor
- Landing Page (`/`)
- Login (`/login`)
- Registrasi Mahasiswa (`/register`)

### 3.2 Mahasiswa
- Dashboard *Unified Split Focus* (`/mahasiswa/dashboard`)
- Tugas (`/mahasiswa/tasks`, `/mahasiswa/tasks/personal/create`, `/mahasiswa/tasks/personal/[id]`, `/mahasiswa/tasks/personal/[id]/edit`, `/mahasiswa/academic-tasks/[id]`)
  - Semua tugas (personal + akademik, dibedakan jelas)
  - Tugas personal
  - Tugas akademik
  - Riwayat (`/mahasiswa/task-history`)
- Planner & Sistem Pakar (`/mahasiswa/study-planner` — integrasi Hari Libur Nasional `Nager.Date` + inferensi `R1–R6`)
- Aktivitas Belajar (`/mahasiswa/study-activities`, `/mahasiswa/study-activities/create`, `/mahasiswa/study-activities/[id]`, `/mahasiswa/study-activities/[id]/edit`)
  - Daftar aktivitas
  - Riwayat (`/mahasiswa/study-history`)
- Mata Kuliah (`/mahasiswa/courses`, `/mahasiswa/courses/[id]`)
- Notifikasi (`/notifications`)
- Pengaturan akun dan tema (`/account`, `/account/password`, `/account/appearance`)

### 3.3 Guru/Dosen
- Dashboard (`/guru-dosen/dashboard`)
- Mata Kuliah Saya (`/guru-dosen/courses`, `/guru-dosen/courses/[id]`, `/guru-dosen/courses/[id]/progress`)
- Tugas Akademik (`/guru-dosen/academic-tasks`, `/guru-dosen/academic-tasks/create`, `/guru-dosen/academic-tasks/[id]`, `/guru-dosen/academic-tasks/[id]/edit`, `/guru-dosen/academic-tasks/[id]/progress`)
- Notifikasi (`/notifications`)
- Pengaturan akun dan tema (`/account`, `/account/password`, `/account/appearance`)

### 3.4 Admin
- Dashboard (`/admin/dashboard`)
- Akun Mahasiswa (`/admin/students`, `/admin/students/[id]`)
- Akun Guru/Dosen (`/admin/lecturers`, `/admin/lecturers/[id]`)
- Mata Kuliah (`/admin/courses`, `/admin/courses/[id]/edit`)
- Enrollment (`/admin/enrollments`)
- Monitoring Akademik read-only (`/admin/academic-monitoring`, `/admin/academic-monitoring/tasks/[id]`)
- Notifikasi milik Admin (`/notifications`)
- Pengaturan akun dan tema (`/account`, `/account/password`, `/account/appearance`)

### 3.5 Visual Sitemap & Multi-Role User Flow

```mermaid
flowchart TD
    V["Visitor: / (Landing)"] --> L["/login"]
    V --> R["/register (Self-Register Mahasiswa)"]
    R --> L
    L --> GUARD{"Cek Role & must_change_password"}
    GUARD -->|"must_change_password = true"| PW["/account/password (Rotasi Wajib)"]
    PW --> GUARD

    GUARD -->|"role = mahasiswa"| MD["/mahasiswa/dashboard (Unified Split Focus)"]
    MD --> MT["/mahasiswa/tasks & /academic-tasks/[id]"]
    MD --> MP["/mahasiswa/study-planner (Sistem Pakar R1-R6)"]
    MP --> MS["/mahasiswa/study-activities/create"]
    MD --> MC["/mahasiswa/courses"]

    GUARD -->|"role = guru_dosen"| DD["/guru-dosen/dashboard"]
    DD --> DC["/guru-dosen/courses & /[id]/progress"]
    DD --> DT["/guru-dosen/academic-tasks (Distribusi & Koreksi)"]

    GUARD -->|"role = admin"| AD["/admin/dashboard"]
    AD --> AU["/admin/students & /admin/lecturers (Arsip/Temp Pass)"]
    AD --> AE["/admin/courses & /admin/enrollments (KRS)"]
    AD --> AM["/admin/academic-monitoring (Strict Read-Only)"]

    MD & DD & AD --> SH["Shared: /notifications, /account, /account/appearance"]
```

## 4. Navigation behavior

### Desktop (`>= 992px`)
- Sidebar tetap terlihat pada `AppShell` (`264px`).
- Header memuat nama halaman, badge role, identitas pengguna, dan tombol toggle tema (`ThemeToggle`) yang tersinkronisasi instan dengan `data-theme`, `data-bs-theme`, dan `color-scheme`.
- Konten utama menggunakan container proporsional (`max-width: 1200px`).
- Navigasi menggunakan `next/link` dengan `aria-current="page"` pada item aktif.

### Mobile & Android Portrait (`360px–991px`)
- **Dual Mobile Navigation Pattern:**
  1. **`MobileBottomNav` (4 Tab Utama Bawah):** Akses satu-jempol untuk destinasi frekuensi tertinggi per peran (*Mahasiswa*: Beranda, Tugas, Planner, Akun; *Guru/Dosen*: Beranda, Mata Kuliah, Tugas, Akun; *Admin*: Beranda, Akun, KRS & MK, Monitor) dengan indikator pill latar + `aria-current="page"`.
  2. **Mobile Drawer (`☰` pada `AppShell`):** Membuka menu lengkap seluruh rute dengan pengelolaan `Escape` dan `role="dialog"`.
  3. **Extended FAB (`.app-mobile-fab`):** Tombol mengambang di atas *Bottom Navigation Bar* pada dashboard untuk aksi pembuatan utama (`+ Tugas Baru`, `+ Tugas Akademik`, `Enrollment`).
- Kartu ringkasan otomatis membentuk **Grid Metrik 2×2** (`col-6`), sementara daftar prioritas tampil sebagai kartu vertikal mudah dipindai tanpa harus menggeser tabel horizontal.

## 5. Page inventory

### 5.1 Shared / public (7 Routes + Error Boundary)
| ID | Page | Route App Router | Purpose |
|---|---|---|---|
| PUB-00 | Landing Page | `/` | Ringkasan platform per peran, status layanan, CTA Masuk/Daftar |
| PUB-01 | Login | `/login` | Username/password login |
| PUB-02 | Student Registration | `/register` | Mahasiswa self-registration |
| SH-01 | Account Profile | `/account` | Informasi akun sendiri |
| SH-02 | Change Password | `/account/password` | Perubahan password & rotasi temporary password |
| SH-03 | Notifications | `/notifications` | Daftar notifikasi milik pengguna |
| SH-04 | Appearance Settings | `/account/appearance` | Kartu pilihan Light / Dark Synchronized |
| SH-05 | Access Denied / Not Found | `not-found.tsx` / `forbidden` | Penanganan akses dan resource |

### 5.2 Mahasiswa (15 Routes)
| ID | Page | Route App Router | Purpose |
|---|---|---|---|
| ST-01 | Dashboard (*Unified Split Focus*) | `/mahasiswa/dashboard` | 4 kartu KPI, feed prioritas gabungan Akademik + Pribadi dengan filter, & rail jadwal belajar |
| ST-02 | Task List | `/mahasiswa/tasks` | Personal + academic task, dibedakan jelas |
| ST-03 | Personal Task Create/Edit | `/mahasiswa/tasks/personal/create`, `/[id]/edit` | Form tugas personal |
| ST-04 | Personal Task Detail | `/mahasiswa/tasks/personal/[id]` | Detail milik sendiri |
| ST-05 | Academic Task Detail | `/mahasiswa/academic-tasks/[id]` | Definisi read-only + progress sendiri |
| ST-06 | Task History | `/mahasiswa/task-history` | Tugas selesai/arsip |
| ST-07 | Study Activity List | `/mahasiswa/study-activities` | Daftar aktivitas belajar |
| ST-08 | Study Activity Create/Edit | `/mahasiswa/study-activities/create`, `/[id]/edit` | Form aktivitas |
| ST-09 | Study Activity Detail | `/mahasiswa/study-activities/[id]` | Detail aktivitas sendiri |
| ST-10 | Study History | `/mahasiswa/study-history` | Aktivitas selesai/arsip |
| ST-11 | Course List | `/mahasiswa/courses` | Mata kuliah yang diikuti |
| ST-12 | Course Detail | `/mahasiswa/courses/[id]` | Informasi mata kuliah dan tugas akademik terkait |
| ST-13 | Study Planner & Expert System | `/mahasiswa/study-planner` | Kalender Libur Nasional (`Nager.Date`) + rekomendasi prioritas Sistem Pakar (`R1–R6`) |

### 5.3 Guru/Dosen
| ID | Page | Route App Router | Purpose |
|---|---|---|---|
| GD-01 | Lecturer Dashboard | `/guru-dosen/dashboard` | Ringkasan mata kuliah, tugas, progres |
| GD-02 | Assigned Course List | `/guru-dosen/courses` | Mata kuliah yang diampu |
| GD-03 | Course Detail/Edit | `/guru-dosen/courses/[id]` | Detail dan pengelolaan nama mata kuliah yang ditugaskan |
| GD-04 | Academic Task List | `/guru-dosen/academic-tasks` | Daftar tugas akademik |
| GD-05 | Academic Task Create/Edit | `/guru-dosen/academic-tasks/create`, `/[id]/edit` | Form definisi tugas |
| GD-06 | Academic Task Detail | `/guru-dosen/academic-tasks/[id]` | Definisi, status tutup, ringkasan |
| GD-07 | Course Progress Overview | `/guru-dosen/courses/[id]/progress` | Monitoring progres per mata kuliah |
| GD-08 | Task Progress Detail | `/guru-dosen/academic-tasks/[id]/progress` | Progres per mahasiswa |
| GD-09 | Close Task Confirmation | Modal pada `GD-06`/`GD-08` | Konfirmasi penutupan tugas |

### 5.4 Admin
| ID | Page | Route App Router | Purpose |
|---|---|---|---|
| AD-01 | Admin Dashboard | `/admin/dashboard` | Ringkasan administrasi |
| AD-02 | Student Account List | `/admin/students` | Cari/lihat akun mahasiswa |
| AD-03 | Student Account Detail | `/admin/students/[id]` | Kelola atribut/status yang diizinkan; arsip/restore |
| AD-04 | Lecturer Account List | `/admin/lecturers` | Cari/lihat akun dosen, termasuk filter arsip |
| AD-05 | Create Lecturer Account | Form pada `/admin/lecturers` | Buat akun Guru/Dosen |
| AD-06 | Lecturer Account Detail | `/admin/lecturers/[id]` | Kelola atribut/status yang diizinkan; arsip/restore dengan cek mata kuliah aktif |
| AD-07 | Course Administration | `/admin/courses`, `/admin/courses/[id]/edit` | Kelola data mata kuliah |
| AD-08 | Enrollment List | `/admin/enrollments` | Daftar enrollment |
| AD-09 | Create/Edit Enrollment | Form & aksi pada `/admin/enrollments` | Kelola enrollment |
| AD-10 | Academic Monitoring | `/admin/academic-monitoring`, `/tasks/[id]` | Monitoring read-only |

## 6. Core journeys

### 6.1 Registration
- Visitor membuka `/register`.
- Mengisi `npm`, `nama_lengkap`, `username`, `password`, `password_confirmation`.
- Kesalahan validasi Zod ditampilkan di dekat field (`ErrorSummary` + inline feedback).
- Server membuat account/profile secara atomik via Prisma transaction.
- Role yang dibuat selalu `mahasiswa`; role tidak dapat dipilih sendiri.

### 6.2 Login/logout
- Login memakai username dan password ke `POST /api/auth/login`.
- Error kredensial tidak membocorkan apakah username terdaftar.
- Setelah login, redirect berdasarkan role (atau ke `/account/password` bila `must_change_password = true`).
- Logout memanggil `POST /api/auth/logout`, mengakhiri sesi di server, dan mengarahkan ke `/login`.

### 6.3 Personal task
- Daftar tugas menampilkan badge `Tugas Pribadi`.
- Tambah/Edit hanya tersedia bagi Mahasiswa pemilik.
- Course optional.
- Status dan priority menggunakan pilihan yang ditentukan (`Sedang` default).
- Archive memerlukan konfirmasi modal React (`ConfirmModal`) dan tidak berarti hard delete.

### 6.4 Academic task
- Badge `Tugas Akademik`.
- Definisi tugas (judul, instruksi, mata kuliah, deadline) read-only bagi mahasiswa.
- Area progres terpisah dan hanya untuk mahasiswa yang sedang login.
- Jika tugas ditutup (`is_closed = true`), kontrol progres mahasiswa dinonaktifkan dan alasan ditampilkan; dosen tetap melihat aksi koreksi.
- Jika tugas diarsipkan (`is_archived = true`), seluruh kontrol progres dinonaktifkan.
- Dosen melihat monitoring berdasarkan mata kuliah yang diampu.
- Admin melihat tampilan monitoring read-only tanpa tombol mutasi.

### 6.5 Study activity
- List menjadi tampilan utama.
- Kalender merupakan tampilan tambahan opsional (di luar scope MVP awal).
- Form memiliki judul, materi, mata kuliah opsional, waktu mulai, durasi, status.
- Aktivitas selesai/arsip dapat dilihat di riwayat.

### 6.6 Enrollment and distribution
- Admin memilih mahasiswa, mata kuliah, tahun akademik, semester.
- UI menampilkan ringkasan periode dan status.
- Setelah enrollment `Terdaftar`, server memproses distribusi tugas yang masih eligible.
- UI menunggu konfirmasi JSON response server sebelum memperbarui tampilan.

### 6.7 Notifications
- Bell/menu menampilkan unread count.
- Notification list (`/notifications`) hanya berisi notifikasi pengguna saat ini.
- Mark as read memanggil API `PATCH /api/notifications/:id/read` atau `read-all` dan memperbarui state server + UI.
- Notifikasi duplikat tidak ditampilkan sebagai event baru.
- Tipe yang tampil: penugasan tugas akademik, deadline tugas akademik H-1, dan pengingat aktivitas belajar 60 menit sebelum mulai.
- Tidak ada halaman preferensi notifikasi pada MVP; pengguna aktif menerima semua tipe yang berlaku.
- Empty state menjelaskan bahwa belum ada notifikasi, bukan menampilkan error.

### 6.8 Archive and restore account
- Admin membuka detail akun dan memilih Arsipkan atau Pulihkan.
- Aksi arsip memakai dialog konfirmasi (`ConfirmModal`) yang menjelaskan bahwa akun tidak dapat login dan data historis tetap disimpan.
- Untuk dosen, pesan penolakan dari API ditampilkan bila masih ada mata kuliah non-arsip.
- Setelah arsip, halaman detail menampilkan label `Diarsipkan` dan aksi Pulihkan.
- Restore tidak menampilkan janji pemulihan progres yang terlewat; UI menyatakan bahwa distribusi baru berlaku setelah restore.

## 7. Forms and validation UX

- Gunakan label permanen (`<label htmlFor="...">`), bukan placeholder sebagai satu-satunya label.
- Tandai field wajib.
- Tampilkan pesan error spesifik dan actionable (disinkronkan dengan error Zod dari API `422` maupun validasi client).
- Pertahankan input form state di React saat validasi gagal atau saat terjadi `409 Conflict` (`row_version`).
- Untuk operasi arsip/tutup, gunakan `ConfirmModal` yang menjelaskan dampak.
- Jangan menampilkan field yang tidak berlaku untuk tipe tugas terpilih.
- Gunakan server validation (Zod di API Route Handler) sebagai sumber kebenaran.

## 8. Data presentation

- List penting mendukung pencarian/filter/pagination melalui query params URL agar shareable dan konsisten di SSR/Client.
- Default sorting harus dijelaskan dan konsisten.
- Tabel monitoring menampilkan data minimal yang dibutuhkan.
- Informasi personal task dan study activity tidak boleh masuk ke Admin monitoring.
- Progress ditampilkan per status, bukan persentase buatan.
- Deadline tidak otomatis mengubah status atau menutup academic task.

## 9. Responsive breakpoints

Nilai breakpoint mengikuti Bootstrap 5.3 (`sm`: 576px, `md`: 768px, `lg`: 992px, `xl`: 1200px). Layout harus diuji setidaknya pada:
- small mobile sekitar 360–390 CSS px;
- large mobile sekitar 414–430 CSS px;
- tablet sekitar 768–1024 CSS px;
- desktop 1280 CSS px ke atas.

## 10. Accessibility and interaction states

- Semua kontrol dapat dioperasikan dengan keyboard.
- Focus state terlihat (`:focus-visible`).
- Dialog React mengelola fokus (focus trap, kembalikan fokus ke trigger, tutup dengan `Escape`).
- Form error dikaitkan ke input (`aria-describedby`, `aria-invalid`) serta `ErrorSummary` fokus saat gagal submit.
- Kontras warna diuji untuk Light dan Dark (target 0 violation `axe-core` WCAG 2.2 A/AA).
- Status memakai teks dan ikon/warna sebagai tambahan.
- Empty state tidak menyembunyikan kemungkinan tindakan yang diizinkan.
- Loading state menonaktifkan tombol submit sementara request API berlangsung (`isSubmitting`) untuk mencegah aksi ganda.

## 11. Artefak Wireframe, Mockup, Interactive Prototype & Evaluasi Usability Testing

### 11.1 Pemetaan Deliverable Tahap 2 SDLC

| Sub-Tahap SDLC | Artefak Proyek | Cakupan |
|---|---|---|
| **2.1 User Flow & IA** | §3.5 dokumen ini & Figma Page `01` | Sitemap 4 peran (41 rute App Router) & diagram alur pengguna *end-to-end*. |
| **2.2 Wireframing (Low-Fi)** | Figma Page `01` + Mode `▦ Wireframe` pada `docs/FULL_UI_UX_PROTOTYPE_SUITE.html` | Tata letak monokrom hitam-putih untuk Web (`1280px`) dan Android (`360×800dp`) pada seluruh 19 layar utama. |
| **2.3 Design System & Mockup (High-Fi)** | `04_DESIGN_SYSTEM.md`, `05_COMPONENT_LIBRARY.md`, Figma Page `02` & `03` | Token warna Light/Dark tersinkronisasi, skala tipografi `Roboto`, komponen Web & Android, serta variasi redesign *Unified Split Focus*. |
| **2.4 Prototyping & Usability Testing** | `docs/FULL_UI_UX_PROTOTYPE_SUITE.html` & `docs/ANDROID_UI_UX_PROTOTYPE.html` + Playwright E2E/A11y | Simulasi interaktif multi-role (Web + Android, Light + Dark) beserta evaluasi skenario pengguna dan audit WCAG 2.2 AA. |

### 11.2 Ringkasan Evaluasi Usability & Perbaikan Desain yang Diterapkan

| Skenario Uji Pengguna | Temuan Awal (*Baseline*) | Perbaikan UI/UX yang Diterapkan (`v2.2.0`) | Hasil Verifikasi |
|---|---|---|---|
| **UT-01 (Mahasiswa):** Menentukan tugas paling mendesak sesaat setelah login | Dashboard awal hanya menampilkan tabel tugas pribadi, sehingga tugas akademik dosen tersembunyi di menu lain. | Diterapkan tata letak **Unified Split Focus** (`StudentDashboardWorkspace`) dengan filter instan (`Semua`, `Akademik`, `Pribadi`) dan rail sesi belajar terdekat. | Tugas akademik & pribadi terlihat dalam 1 layar tanpa berpindah menu (`0 klik` tambahan). |
| **UT-02 (Semua Peran):** Mengganti tema Terang ↔ Gelap dari header dan halaman pengaturan | Toggle header hanya mengubah `data-theme` tanpa `data-bs-theme`/`color-scheme`, dan state radio `/account/appearance` tidak sinkron langsung. | Dibangun sinkronisasi terpusat `src/lib/theme.ts` (`data-theme` + `data-bs-theme` + `color-scheme` + `CustomEvent` + `localStorage`) & kartu pilihan `.app-theme-choice`. | Sinkron 100% tanpa kedipan SSR dan lulus unit test + audit kontras `0 violations`. |
| **UT-03 (Mobile / Android `360–390px`):** Berpindah menu utama dengan satu tangan di ponsel | Pengguna ponsel harus selalu membuka tombol hamburger di kiri atas untuk berpindah antar halaman utama. | Ditambahkan **`MobileBottomNav` (4 tab)** + **Extended FAB** di bawah layar mobile, sambil mempertahankan *Navigation Drawer* untuk menu sekunder. | Jangkauan jempol langsung ke 4 menu inti di semua role; drawer tetap lulus uji `Escape` keyboard. |
| **UT-04 (Dosen & Admin):** Membedakan aksi mutasi Dosen vs pemantauan Read-Only Admin | Tabel polos menyulitkan pembedaan cepat antara mode koreksi dosen dan audit read-only admin. | Kartu ringkasan berikon, tombol ganda `Pantau Progres` / `Detail` pada Dosen, serta badge eksplisit `Read-Only` + panel tata kelola privasi pada Admin. | Batas kewenangan jelas secara visual dan ditegakkan identik oleh Policy server. |

## 12. Keputusan UX yang Telah Dikunci (Zero Open UX Items)

- **Identitas Visual & Tipografi:** Ikon `bi-journal-check` + label **Manajemen Tugas**, font stack sistem modern (`Segoe UI` / `Roboto` / sans-serif) dengan skala `rem` responsif.
- **Perilaku Navigasi:** Sidebar tetap `264px` di desktop (`>= 992px`); kombinasi `MobileBottomNav` 4 tab + `MobileNavOffcanvas` drawer + `Extended FAB` di layar `< 992px`.
- **Metrik Dashboard per Peran:** Mahasiswa = 4 kartu (2×2 mobile / 4 kolom desktop); Guru/Dosen = 3 kartu (`col-6 col-lg-4`); Admin = 4 kartu (`col-6 col-xl-3`).
- **Tampilan Kalender Belajar:** Daftar terurut + integrasi *Holiday-Aware Study Planner* (`ST-13`) dikunci untuk rilis `v2.2`; kalender grid bulanan *drag-and-drop* masuk backlog `v2.3+`.
- **Paginasi & Pengurutan Default:** Default `limit = 10` (maks `50`/`100` tervalidasi Zod), tugas aktif diurutkan berdasarkan `deadline ASC` (terdekat lebih dulu), dan notifikasi berdasarkan `tanggal_dibuat DESC`.
