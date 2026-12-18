# 00 — PROJECT OVERVIEW

| Metadata | Nilai |
|---|---|
| Project | Aplikasi Manajemen Tugas dan Belajar Mahasiswa |
| Document ID | DOC-00 |
| Version | 2.1.0 |
| Status | Approved Baseline — Next.js Full-Stack Migration (v2.1.0) |
| Last Updated | 2026-11-29 |
| Platform | Web Application only |
| Application Style | Next.js `15.5.29` Full-Stack Modular Monolith |
| Frontend | Next.js `15.5.29` (App Router) + React `19.3.1` + TypeScript `5.9.3` + Bootstrap `5.3.9` + Bootstrap Icons `1.13.2` |
| ORM & Database | **Prisma ORM `7.10.1`** (`@prisma/adapter-mariadb`) + **MySQL `8.4 LTS`** (`8.4.13`, `InnoDB`, `utf8mb4`, `db_manajemen_akademik`) via **Prisma Migrate** |
| Auth & Validation | **Better Auth `1.7.29`** (`username()` plugin, `bcryptjs 3.0.3`) + **Zod `4.6.7`** |
| Queue & Scheduler | **BullMQ `6.7.10`** (`ioredis 6.1.0`) + **Redis `8` (`8.0.6`)** + Linux Cron |
| Runtime & DB Access | **Node.js `22 LTS`** (`v22.23.5`, `Server-side only`) |

## 1. Identitas dan ringkasan

Aplikasi Manajemen Tugas dan Belajar Mahasiswa adalah aplikasi web untuk membantu mahasiswa mengelola tugas pribadi, menerima dan memperbarui progres tugas akademik, serta merencanakan aktivitas belajar. Guru/Dosen membuat dan mengelola tugas akademik untuk mata kuliah yang diampu serta memantau progres mahasiswa. Admin mengelola akun, pendaftaran mata kuliah, dan melakukan monitoring terbatas.

Aplikasi diakses melalui browser desktop, tablet, maupun mobile. Baseline tidak mencakup aplikasi Android terpisah.

## 2. Latar belakang dan masalah

Mahasiswa perlu mengelola tugas dari berbagai mata kuliah, deadline, prioritas, status penyelesaian, serta jadwal dan materi belajar. Tugas akademik yang dibuat dosen perlu didistribusikan kepada mahasiswa yang terdaftar, dengan progres yang tersimpan secara independen per mahasiswa.

Sistem menyediakan satu aplikasi terpusat dengan pembagian kewenangan Mahasiswa, Guru/Dosen, dan Admin.

## 3. Tujuan produk

| ID | Tujuan | Indikator hasil |
|---|---|---|
| PG-01 | Pengelolaan tugas | Mahasiswa dapat membuat, melihat, memperbarui, dan mengarsipkan tugas personal sesuai aturan. |
| PG-02 | Pengelolaan progres akademik | Progres tugas akademik tersimpan per mahasiswa dan dapat dipantau pihak berwenang. |
| PG-03 | Perencanaan belajar | Mahasiswa dapat mengelola aktivitas belajar dan riwayatnya. |
| PG-04 | Pengelolaan perkuliahan | Data mata kuliah dan enrollment tersedia sesuai kewenangan. |
| PG-05 | Administrasi akun | Admin dapat mengelola akun Mahasiswa dan membuat akun Guru/Dosen. |
| PG-06 | Pengingat | Pengguna menerima notifikasi web sesuai pemicu dan preferensi yang ditetapkan. |
| PG-07 | Keamanan dan privasi | Data dan operasi dibatasi berdasarkan role, ownership, dan relasi sumber daya. |
| PG-08 | Akses web responsif | Fungsi inti dapat digunakan pada browser modern desktop dan mobile. |

## 4. Stakeholder dan role

### 4.1 Mahasiswa
- Mendaftar akun sendiri.
- Login dengan username dan password.
- Mengelola tugas personal miliknya.
- Melihat tugas akademik yang didistribusikan kepadanya.
- Memperbarui progres tugas akademik miliknya sendiri.
- Melihat mata kuliah tempat ia terdaftar.
- Mengelola aktivitas belajar pribadi.
- Membaca notifikasi miliknya.

### 4.2 Guru/Dosen
- Akun dibuat oleh Admin.
- Mengelola mata kuliah yang ditugaskan kepadanya sesuai kebijakan akses.
- Membuat, memperbarui, dan menutup tugas akademik pada mata kuliah yang diampu.
- Tugas akademik diberikan kepada seluruh mahasiswa yang memenuhi syarat enrollment.
- Memantau progres mahasiswa pada mata kuliah yang diampu.
- Dapat melakukan koreksi status progres sesuai kewenangan yang disetujui; identitas pelaku perubahan dicatat.

### 4.3 Admin
- Akun Admin disiapkan saat deployment melalui proses operasional yang terlindungi.
- Mengelola akun mahasiswa.
- Membuat dan mengelola akun Guru/Dosen.
- Mengelola data mata kuliah dalam cakupan administrasi.
- Mengelola enrollment mahasiswa ke mata kuliah.
- Monitoring definisi tugas akademik dan progres mahasiswa secara read-only.
- Tidak memiliki akses bebas terhadap isi tugas personal atau aktivitas belajar pribadi.
- Tidak boleh mengubah progres akademik mahasiswa melalui fungsi monitoring.

## 5. Baseline platform dan teknologi

| Area | Keputusan |
|---|---|
| Platform | Web Application saja (`USER-DECIDED`) |
| Frontend | Next.js `15.5.29` (App Router) + React `19.3.1` + TypeScript `5.9.3` (`USER-DECIDED`, 2026-11-29) |
| Application architecture | Next.js `15.5.29` Full-Stack Modular Monolith dalam satu repository (`USER-DECIDED`, 2026-11-27) |
| Authentication | **Better Auth `1.7.29`** (stateful database session `auth_sessions`, `auth_accounts`, `auth_verifications`, plugin `username()`, `generateId: "serial"`, `bcryptjs 3.0.3` untuk `$2y$12$`/`$2b$12$`) (`USER-DECIDED & VERIFIED`, 2026-11-29) |
| Authorization | Role Guard + Server-side Resource Policy layer (`src/modules/*/policy.ts`) + Prisma query scoping (`USER-DECIDED`) |
| Validation | **Zod `4.6.7` (`^4.5.4`)** schema validation di server dan reusable pada form client (`USER-DECIDED & VERIFIED`, 2026-11-29) |
| Login | Username + password (`USER-DECIDED`) |
| Password recovery | Admin memberikan temporary password (`USER-DECIDED`) |
| Connectivity | Online-first; koneksi diperlukan (`USER-DECIDED`) |
| Background jobs & queue | **BullMQ `6.7.10`** (`ioredis 6.1.0`) + **Redis `8` (`8.0.6`, `noeviction`)** (`USER-DECIDED & VERIFIED`, 2026-11-29) |
| Notification & scheduler | In-app web notification + **Linux Cron + BullMQ Job Scheduler** (`upsertJobScheduler`) (`USER-DECIDED & VERIFIED`, 2026-11-29) |
| Navigation | Sidebar desktop + navigasi ringkas mobile (`USER-DECIDED`) |
| Theme | Light dan Dark (`USER-DECIDED`) |
| CSS | **Bootstrap `5.3.9` (`5.x`)** + **Bootstrap Icons `1.13.2`** + CSS Custom Properties (`USER-DECIDED`, REC-15) |
| API | Next.js REST API Route Handlers (`/api/...`) + Server Component data loading (`USER-DECIDED`, 2026-11-27) |
| Concurrency | Ditinjau berdasarkan jenis data + guard `row_version` via Prisma (`USER-DECIDED`) |
| Browser | Chrome, Firefox, Safari modern (`USER-DECIDED`) |
| Deployment | Satu VM OCI untuk Nginx, **Node.js `22 LTS`** (Next.js App + BullMQ Worker/Scheduler), **Redis `8`**, dan **MySQL `8.4 LTS`** (`USER-DECIDED`) |
| Database & ORM | **MySQL `8.4 LTS`** (`8.4.13`, `InnoDB`, `utf8mb4`, `db_manajemen_akademik`) + **Prisma ORM `7.10.1`** (`@prisma/adapter-mariadb@7.10.1`) + **Prisma Migrate `7.x`** (`USER-DECIDED & VERIFIED`, 2026-11-29) |
| Database access | **Server-side only** (dilarang akses langsung dari client/browser) (`USER-DECIDED`, 2026-11-27) |
| Migration strategy | **Replace** (Laravel → Next.js; data & skema bisnis lama dipertahankan sejauh kompatibel) (`USER-DECIDED`, 2026-11-27) |
| Server language | **TypeScript `5.9.3`** pada **Node.js `22 LTS`** (`v22.23.5`) (`USER-DECIDED & VERIFIED`, 2026-11-29) |
| Testing & QA | **Vitest `5.1.2`** (Unit & Integration), **Playwright `1.65.1`** + `@axe-core/playwright` (E2E & A11y), **TypeScript `5.9.3`**, **ESLint `9.39.5`** (`USER-DECIDED & VERIFIED`, 2026-11-29) |

## 6. Aturan bisnis yang dipertahankan

1. Terdapat tiga role: Mahasiswa, Guru/Dosen, Admin.
2. Mahasiswa mendaftar sendiri; Admin membuat akun Guru/Dosen.
3. Satu mata kuliah memiliki tepat satu Guru/Dosen pengampu; satu Guru/Dosen dapat mengampu beberapa mata kuliah.
4. Enrollment Mahasiswa–Mata Kuliah adalah many-to-many.
5. Tugas personal dapat dikaitkan dengan mata kuliah secara opsional.
6. Tugas akademik wajib terkait mata kuliah yang dikelola Guru/Dosen pembuatnya.
7. Aktivitas belajar dapat dikaitkan dengan mata kuliah secara opsional.
8. Tugas akademik didistribusikan kepada seluruh mahasiswa dengan enrollment `Terdaftar` pada saat pembuatan.
9. Mahasiswa yang mendaftar kemudian menerima progres untuk tugas yang masih terbuka dan belum diarsipkan.
10. Distribusi idempotent: tidak membuat duplikasi dan tidak mereset progres yang telah ada.
11. Progres awal adalah `Belum Dikerjakan`.
12. Deadline tugas akademik bersifat informasi; kelayakan distribusi ditentukan oleh `is_closed`, bukan semata deadline.
13. Keluar dari mata kuliah tidak menghapus riwayat progres.
14. Tugas yang selesai tetap menjadi riwayat, bukan dihapus otomatis.
15. Tugas akademik memiliki definisi terpusat dan tabel progres individual.
16. Status tugas hanya `Belum Dikerjakan`, `Sedang Dikerjakan`, `Selesai`.
17. Status aktivitas belajar hanya `Direncanakan`, `Sedang Berlangsung`, `Selesai`.
18. Prioritas hanya `Rendah`, `Sedang`, `Tinggi`.
19. Arsip dilakukan secara soft archive; data historis dan relasi penting dipertahankan.
20. Admin tidak memperoleh akses ke isi data personal hanya karena memiliki role Admin.
21. Arsip akun menonaktifkan akun dan dapat dipulihkan; dosen hanya dapat diarsipkan tanpa mata kuliah non-arsip; restore tidak membackfill progres.
22. Notifikasi MVP: distribusi tugas akademik, deadline akademik H-1, dan aktivitas belajar 60 menit sebelum mulai; retensi 90 hari; tanpa preferensi per pengguna.
23. Setelah tugas akademik ditutup, mahasiswa terkunci; dosen pengampu boleh koreksi dengan audit; tugas berarsip terkunci untuk semua.
24. Otorisasi resource wajib memakai Server-side Policy layer di samping role guard dan query scoping.

## 7. Ruang lingkup MVP

### In scope
- Registrasi Mahasiswa.
- Login/logout dan session management.
- Manajemen akun oleh Admin.
- Manajemen mata kuliah dan enrollment sesuai kewenangan.
- Tugas personal.
- Tugas akademik dan distribusi progres.
- Monitoring progres.
- Aktivitas belajar personal.
- Riwayat dan arsip.
- Notifikasi dalam aplikasi web (didukung BullMQ + Redis dan Cron + BullMQ Job Scheduler).
- Preferensi Light/Dark.
- Responsive UI.

### Out of scope
- Android native app, Kotlin, Jetpack Compose.
- Room, WorkManager, offline-first, background device sync.
- Token otentikasi client mobile terpisah.
- FCM, browser push, dan email notification pada MVP kecuali disetujui kemudian.
- Integrasi LMS/SIAKAD eksternal.
- Penilaian, pengumpulan berkas tugas, rubrik nilai, persentase progres, checklist subtask, dan gamifikasi.
- AI features.
- Multi-tenant SaaS.
- Microservices, Kubernetes, dan pemisahan repository backend/frontend terpisah.

## 8. Deployment overview

Target adalah satu VM OCI. Rekomendasi awal sebelumnya adalah VM ARM Ampere A1 dengan 2 OCPU dan 12 GB RAM serta Ubuntu Server ARM64, tetapi ketersediaan kapasitas, kuota, dan parameter final harus diverifikasi saat provisioning. Nginx (reverse proxy HTTPS), Node.js (Next.js App Server + BullMQ Worker/Job Scheduler), Redis, dan MySQL berjalan pada VM yang sama. HTTPS wajib untuk deployment publik.

Backup database harus disimpan di luar VM. MySQL dan Redis tidak boleh dibuka langsung ke internet. Detail backup retention, RPO/RTO, firewall, dan monitoring masih `TBD`.

## 9. Dokumen turunan

Lihat `README.md` untuk daftar dan urutan dokumen. PRD menjadi sumber kebutuhan produk; SRS menurunkan kebutuhan yang dapat diuji; DB dan arsitektur menjabarkan implementasi Next.js + Prisma + BullMQ; Testing Strategy mengikat persyaratan ke test case; `15_LEGACY_AUDIT_REPORT.md` mencatat hasil audit baseline Laravel sebelum migrasi.

## 10. Keputusan terbuka

| ID | Topik | Status |
|---|---|---|
| TBD-PO-01 | Kebijakan transfer ownership tugas personal | OPEN |
| TBD-PO-02 | Waktu pengingat, lead time, preferensi, dan retensi notifikasi | USER-DECIDED (2026-11-19): lihat aturan 22 |
| TBD-PO-03 | Retensi audit log | OPEN (retensi notifikasi sudah 90 hari) |
| TBD-PO-04 | Target performa terukur dan kapasitas | OPEN |
| TBD-PO-05 | Browser support floor dan versi Nginx/Ubuntu/Node.js/Redis | PARTIALLY DECIDED — Node.js `22 LTS` (`v22.23.5`), Redis `8` (`8.0.6`), MySQL `8.4.13`, BullMQ `6.7.10`, Zod `4.6.7`, Better Auth `1.7.29` terverifikasi (2026-11-29); versi Nginx/Ubuntu OS dikunci saat provisioning OCI |
| TBD-PO-06 | Parameter final VM OCI, backup, RPO/RTO | OPEN |
| TBD-PO-07 | Matriks concurrency final per entitas/operasi | PARTIALLY DECIDED |
| TBD-PO-08 | Finalisasi konvensi BigInt & schema Prisma | USER-DECIDED & VERIFIED (2026-11-29) — `User.id @map("id_user")`, `generateId: "serial"`, serializer string JSON, `externalTables` |
| TBD-PO-09 | Alur arsip mahasiswa/guru_dosen dan konsekuensinya | USER-DECIDED (2026-11-19): arsip + restore, akun nonaktif, dosen bebas mata kuliah aktif |
| TBD-PO-10 | Kebijakan pembaruan progres setelah tugas akademik ditutup | USER-DECIDED (2026-11-19): mahasiswa terkunci; dosen koreksi; arsip terkunci |

## 11. Change control

Perubahan pada keputusan `USER-DECIDED` memerlukan persetujuan pemilik proyek. Dokumen berstatus Draft sampai seluruh keputusan yang memblokir implementasi ditutup. Implementasi tidak boleh menganggap rekomendasi atau TBD sebagai keputusan final.
