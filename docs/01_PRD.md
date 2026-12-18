# 01 — PRODUCT REQUIREMENTS DOCUMENT (PRD)

| Metadata | Nilai |
|---|---|
| Document ID | DOC-01 |
| Version | 2.2.0 |
| Status | Approved & Synchronized Baseline — SDLC Stage 1 (v2.2.0) |
| Platform | Responsive Web Application (Desktop & Mobile) + REST JWT Ready for Android Client |
| Product | Aplikasi Manajemen Tugas dan Belajar Mahasiswa |

## 1. Tujuan dokumen

PRD mendefinisikan masalah, tujuan, pengguna, ruang lingkup, kemampuan produk, aturan bisnis, dan batasan dari sudut pandang pengguna. PRD menjadi sumber utama kebutuhan produk untuk `02_SRS.md`.

Status asal kebutuhan:
- `SOURCE-DEFINED`: berasal dari tugas awal.
- `USER-DECIDED`: disetujui pemilik proyek.
- `PROPOSED`: rekomendasi yang belum final.
- `TBD`: belum diputuskan.

## 2. Identifikasi masalah, analisis kompetitor & nilai tambah (UVP)

### 2.1 Rumusan masalah utama pengguna
1. **Fragmentasi beban akademik & pribadi (Mahasiswa):** Tugas resmi dari dosen, target belajar mandiri, dan jadwal sesi belajar tersebar di banyak kanal (grup chat, LMS kampus, catatan pribadi), sehingga mahasiswa sering melewatkan tenggat atau salah menentukan prioritas, terutama saat berdekatan dengan hari libur nasional.
2. **Ketidakpastian distribusi & pemantauan progres (Guru/Dosen):** Pada grup pesan atau pencatatan manual, dosen sulit memastikan seluruh mahasiswa terdaftar—termasuk mahasiswa yang terlambat mendaftar KRS (*late enrollment*)—menerima tugas secara konsisten tanpa duplikasi, serta sulit memantau status pengerjaan tiap individu secara terukur.
3. **Dilema tata kelola vs privasi (Administrator):** Kampus memerlukan pengelolaan akun, siklus arsip, *enrollment* KRS, dan *monitoring* akademik terpusat, tetapi sistem konvensional kerap mengekspos catatan pribadi mahasiswa kepada admin atau menghapus riwayat progres secara destruktif saat perubahan KRS.

### 2.2 Analisis kompetitor

| Aspek Perbandingan | Google Classroom / LMS Kampus | Notion / Trello (Personal Tool) | SIAKAD Konvensional | **Aplikasi Ini (v2.2)** |
|---|---|---|---|---|
| **Distribusi Tugas Akademik Resmi** | Ya (per kelas) | Tidak ada struktur KRS/Dosen | Terbatas / tidak *real-time* | **Ya (Idempotent + *Late Enrollment* otomatis)** |
| **Ruang Tugas & Aktivitas Belajar Pribadi** | Tidak ada ruang privat mahasiswa | Ya, namun terpisah dari KRS kampus | Tidak ada | **Ya (100% privat, terisolasi dari Dosen/Admin)** |
| **Deteksi Libur Nasional & Sistem Pakar Belajar** | Tidak ada | Manual / butuh template pihak ketiga | Tidak ada | **Ya (API `Nager.Date` + *Forward-Chaining* `R1–R6`)** |
| **Tata Kelola Arsip Non-Destruktif & Lock Konkurensi** | Terbatas | Tidak ada kontrol akademik | Sering *hard-delete* | **Ya (*Soft-archive* + `row_version` `409` guard)** |
| **Aksesibilitas & Sinkronisasi Tema** | Bervariasi | Bervariasi | Umumnya belum responsif/gelap | **WCAG 2.2 AA (`0 violations`) + Light/Dark Sync** |

### 2.3 Nilai tambah utama (*Unique Value Proposition* / UVP)
1. **Unified Academic & Personal Workspace dengan Privasi Ketat:** Menyatukan tugas akademik dosen dan tugas/aktivitas belajar pribadi mahasiswa dalam satu layar fokus (*Unified Split Focus*), dengan penegakan *Policy Layer* server yang menjamin Dosen dan Admin tidak pernah dapat mengintip data pribadi mahasiswa (`404` *non-disclosure policy*).
2. **Idempotent Distribution & Safe Lifecycle Governance:** Menjamin setiap mahasiswa berstatus `Terdaftar` (termasuk *late enrollment*) otomatis mendapatkan tepat satu baris progres tanpa mereset progres lama, ditambah perlindungan *soft-archive* dan *optimistic locking* (`row_version`).
3. **Holiday-Aware Study Planner Berbasis Sistem Pakar (`R1–R6`):** Mengintegrasikan kalender hari libur nasional Indonesia (`Nager.Date` + Redis cache 24 jam) dengan mesin inferensi *forward-chaining* untuk memberi skor urgensi (`0–100`) dan memajukan saran jadwal belajar sebelum hari libur.

### 2.4 Deskripsi & batasan konektivitas produk
Aplikasi web modern terpusat yang membutuhkan koneksi internet (*online-first*). Server menyimpan data secara terpusat di MySQL 8.4 LTS dan menyediakan antarmuka Web Responsif (Desktop & Mobile) serta REST API berautentikasi Session Cookie maupun JWT Bearer. Tidak ada *local-first mode* atau sinkronisasi offline pada rilis ini.

## 3. Tujuan, indikator keberhasilan & penentuan MVP

| ID | Goal | Indikator Keberhasilan Terukur |
|---|---|---|
| PG-01 | Mengelola tugas personal | Mahasiswa dapat membuat, mengubah, memfilter, dan mengarsipkan tugas pribadi dengan validasi server & *optimistic locking*. |
| PG-02 | Menyampaikan tugas akademik | 100% mahasiswa dengan *enrollment* `Terdaftar` menerima tepat 1 baris progres per tugas akademik secara idempotent. |
| PG-03 | Melacak & mengoreksi progres | Mahasiswa memperbarui progres tugas terbuka; dosen memantau dan dapat mengoreksi progres dengan jejak `id_user_diubah_oleh`. |
| PG-04 | Merencanakan belajar cerdas | Mahasiswa mengelola jadwal aktivitas belajar pribadi serta memperoleh rekomendasi prioritas Sistem Pakar sadar-libur nasional. |
| PG-05 | Mengelola struktur akademik | Admin mengelola akun, *temporary password* 72 jam, mata kuliah, dan siklus *enrollment* KRS tanpa kehilangan riwayat. |
| PG-06 | Mengingatkan pengguna | Notifikasi *in-app* terdeduplikasi `(id_user, dedup_key)` terkirim untuk tugas baru, H-1 tenggat akademik, dan H-60 menit belajar. |
| PG-07 | Menjaga keamanan & privasi | Otorisasi 2 lapis (*Role Guard + Policy Layer*) menolak akses lintas pemilik (`404`) dan pelanggaran peran (`403`). |
| PG-08 | Akses responsif & aksesibel | Antarmuka Desktop (`1280px+`) & Mobile (`360–390px`) lulus `0 violations` WCAG 2.2 AA pada tema Terang dan Gelap sinkron. |

### 3.1 Penentuan MVP (Rilis Baseline `v1.0`–`v2.2`) vs Backlog Berikutnya (`v2.3+`)

| Klasifikasi | Fitur yang Termasuk | Status |
|---|---|---|
| **Wajib Hadir (In-Scope Baseline `v2.2`)** | Autentikasi Session Cookie + JWT Bearer, Temporary Password 72 jam, CRUD & Soft-Archive Tugas Personal, Distribusi Tugas Akademik Idempotent + Late Enrollment + Post-Close Lock, Aktivitas Belajar Pribadi, Notifikasi In-App Terjadwal (BullMQ + Redis, retensi 90 hari), Holiday-Aware Study Planner + Sistem Pakar `R1–R6`, Monitoring Akademik Read-Only Admin, Light/Dark Theme Synchronized, Mobile Bottom Navigation & FAB. | **SELESAI & TERVERIFIKASI** |
| **Backlog Iterasi Berikutnya (`v2.3+`)** | Pengaturan preferensi notifikasi per pengguna (`notifikasi_preferensi`), pengiriman Email / Web Push Notification (FCM), tampilan kalender bulanan *drag-and-drop*, pengajuan KRS mandiri oleh mahasiswa (workflow status `Ditolak`), lampiran berkas pengumpulan tugas (*Object Storage*), dan proyek aplikasi *native* Android (`.aab`) terpisah di atas endpoint JWT yang sudah siap. | **BACKLOG PASCA-RILIS** |

Target kualitas non-fungsional baseline yang disepakati: waktu muat halaman awal `< 2,0 detik`, latensi p95 API internal `< 500 ms`, batas tunggu API eksternal `5 detik` (dengan *graceful degradation*), dan target ketersediaan sistem `99,5%` (rincian teknis mengacu ke `02_SRS.md` §5).

## 4. Persona dan kebutuhan pengguna

### 4.1 Mahasiswa
Mahasiswa membutuhkan satu tempat untuk:
- mencatat tugas personal;
- melihat tugas akademik dari mata kuliah yang diikuti;
- memperbarui progres akademik miliknya;
- mengelola jadwal, materi, durasi, dan status aktivitas belajar;
- melihat riwayat dan notifikasi.

### 4.2 Guru/Dosen
Guru/Dosen membutuhkan:
- daftar mata kuliah yang diampu;
- pembuatan tugas akademik;
- distribusi tugas ke seluruh mahasiswa eligible;
- penutupan tugas;
- monitoring progres per mahasiswa;
- koreksi progres pada ruang lingkup yang diampu, dengan pencatatan aktor perubahan.

### 4.3 Admin
Admin membutuhkan:
- pengelolaan akun Mahasiswa;
- pembuatan dan pengelolaan akun Guru/Dosen;
- pengelolaan enrollment;
- pengelolaan data mata kuliah sesuai kewenangan;
- monitoring akademik read-only;
- pemberian temporary password.

Admin bukan superuser untuk konten pribadi mahasiswa.

## 5. Matriks kewenangan produk

| Kemampuan | Mahasiswa | Guru/Dosen | Admin |
|---|---|---|---|
| Registrasi Mahasiswa | Ya, untuk diri sendiri | Tidak | Tidak |
| Login | Ya | Ya | Ya |
| Kelola akun Mahasiswa | Tidak | Tidak | Ya |
| Buat akun Guru/Dosen | Tidak | Tidak | Ya |
| Kelola tugas personal | Milik sendiri | Tidak | Tidak |
| Lihat isi tugas personal | Milik sendiri | Tidak | Tidak |
| Kelola aktivitas belajar | Milik sendiri | Tidak | Tidak |
| Lihat isi aktivitas belajar | Milik sendiri | Tidak | Tidak |
| Lihat mata kuliah | Enrollment sendiri | Mata kuliah yang diampu | Semua sesuai fungsi administrasi |
| Kelola mata kuliah | Tidak | Yang ditugaskan | Semua |
| Kelola enrollment | Tidak | Tidak, kecuali keputusan terpisah | Ya |
| Buat/edit/tutup tugas akademik | Tidak | Mata kuliah yang diampu | Tidak |
| Update progres akademik | Progres sendiri | Koreksi pada mata kuliah yang diampu | Tidak |
| Monitoring progres akademik | Progres sendiri | Mata kuliah yang diampu | Read-only sesuai cakupan |
| Baca notifikasi sendiri | Ya | Ya | Ya |
| Baca notifikasi pengguna lain | Tidak | Tidak | Tidak |

Catatan: matriks ini mengikuti keputusan bisnis yang sudah disetujui. Jika hak dosen untuk mengubah assignment dosen pengampu perlu dipisahkan dari pengelolaan detail mata kuliah, detail tersebut harus ditinjau sebagai keputusan tersendiri; jangan memberi akses lintas mata kuliah.

## 6. Modul dan kebutuhan produk

### 6.1 Authentication dan account
- Mahasiswa mendaftar sendiri.
- Guru/Dosen dibuat oleh Admin.
- Login menggunakan username + password.
- Autentikasi menggunakan sesi web terverifikasi di server.
- Password disimpan dalam bentuk hash kriptografis yang aman.
- Pemulihan dilakukan dengan temporary password dari Admin.
- Penggunaan aplikasi membutuhkan koneksi internet.
- Akun nonaktif tidak boleh memperoleh sesi akses baru.
- Logout mengakhiri sesi pada server.
- Akun Admin awal dibuat melalui proses provisioning/seeding operasional yang terlindungi saat deployment; tidak ada public Admin registration.

Keputusan 2026-11-18 & 2026-12-01 (`USER-DECIDED`, `PRD-TBD-016` & `PRD-TBD-019`):
- Temporary password berlaku **72 jam**, wajib diganti pada login pertama, dan seluruh route selain ubah password/logout diblokir sampai password diganti. Admin yang menerbitkan ulang temporary password mereset expiry dan flag wajib ganti.
- Masa berlaku sesi web stateful (**Better Auth** `auth_sessions`) adalah **2 jam (`7200 detik`)** dengan perpanjangan aktif (*sliding update age* `3600 detik`). Untuk klien API/Bruno dan persiapan integrasi mobile Android, tersedia autentikasi **JWT Bearer** dengan `accessToken` **15 menit** dan `refreshToken` **7 hari** yang dapat dicabut (*revoke*) melalui Redis.

### 6.2 Tugas personal
- Mahasiswa dapat membuat, melihat, mengubah, dan mengarsipkan tugas personal miliknya.
- Mata kuliah opsional.
- Data mencakup judul, deskripsi, deadline, prioritas, status, dan timestamp.
- Prioritas: Rendah, Sedang, Tinggi.
- Status: Belum Dikerjakan, Sedang Dikerjakan, Selesai.
- Tugas Selesai masuk riwayat dan tidak otomatis dihapus.
- Akses ke data dibatasi berdasarkan pemilik.
- Kebijakan transfer ownership (`PRD-TBD-017`, `USER-DECIDED`): **tidak diizinkan** pada rilis baseline; tugas personal melekat permanen pada profil Mahasiswa pembuatnya demi menjaga integritas privasi.

### 6.3 Tugas akademik
- Hanya Guru/Dosen dapat membuat definisi tugas akademik.
- Tugas harus terhubung ke mata kuliah yang dikelola pembuat.
- Satu definisi tugas disimpan satu kali.
- Semua mahasiswa dengan enrollment aktif/eligible menerima satu baris progres.
- Progres setiap mahasiswa independen.
- Status awal `Belum Dikerjakan`.
- Mahasiswa hanya mengubah progres miliknya sendiri.
- Guru/Dosen dapat memantau progres dan melakukan koreksi dalam mata kuliah yang diampu sesuai aturan.
- Admin hanya monitoring read-only.
- Deadline bersifat informasi, bukan syarat distribusi.
- Tugas dianggap eligible untuk distribusi susulan jika belum ditutup (`is_closed = false`) dan belum diarsipkan.
- Menutup tugas menghentikan distribusi progres baru.
- Setelah tugas ditutup (`is_closed = true`), mahasiswa tidak dapat mengubah progres; dosen pengampu tetap dapat mengoreksi progres dengan pencatatan aktor. Tugas yang diarsipkan terkunci untuk semua role.
- Distribusi harus idempotent dan tidak boleh membuat ulang atau mereset progress.

### 6.4 Aktivitas belajar
- Mahasiswa mengelola aktivitas belajar pribadi.
- Mata kuliah opsional.
- Data: judul, materi, waktu mulai, durasi menit, status, tanggal dibuat.
- Durasi harus lebih besar dari nol.
- Status: Direncanakan, Sedang Berlangsung, Selesai.
- Aktivitas selesai tetap dapat dilihat di riwayat.
- Guru/Dosen dan Admin tidak memiliki akses isi aktivitas pribadi.

### 6.5 Mata kuliah dan enrollment
- Satu mata kuliah memiliki tepat satu Guru/Dosen pengampu.
- Satu Guru/Dosen dapat mengampu banyak mata kuliah.
- Relasi mahasiswa–mata kuliah many-to-many.
- Admin mengelola enrollment.
- Data enrollment menyimpan mahasiswa, mata kuliah, tahun akademik, semester, tanggal daftar, dan status.
- Unique key periode: mahasiswa + mata kuliah + tahun akademik + semester.
- Status enrollment: Terdaftar, Ditolak, Dibatalkan, Selesai.
- Hanya status `Terdaftar` yang eligible menerima distribusi tugas baru.
- Enrollment yang dibatalkan/selesai tidak menghapus progress historis.
- Re-enrollment pada periode yang sama mengaktifkan kembali baris yang sama; periode akademik berbeda membuat baris baru.
- Arsip mata kuliah tidak menghapus tugas/progress.

Keputusan 2026-11-18:
- Dosen pengampu dapat mengubah **nama** mata kuliah yang diampu; kode mata kuliah dan penugasan dosen tetap kewenangan Admin. Perubahan memakai guard `row_version`.
- Enrollment yang dibuat Admin selalu berstatus `Terdaftar`. Admin dapat mengubah `Terdaftar` → `Dibatalkan` atau `Terdaftar` → `Selesai`. `Selesai`/`Dibatalkan` dapat diaktifkan kembali menjadi `Terdaftar` melalui aksi enrollment periode yang sama. `Ditolak` hanya berlaku untuk alur pengajuan mahasiswa yang tidak termasuk MVP sehingga tidak ditawarkan di UI. Lihat REC-04/`PRD-TBD-022`.
- `tanggal_daftar` tidak ditimpa saat reaktivasi; waktu reaktivasi tercatat pada `updated_at`. Lihat REC-05.
- Field akun yang boleh diubah Admin: `nama_lengkap` saja. `username`, `npm`, dan `nip_guru` tidak dapat diubah pada MVP karena menjadi identifier login dan riwayat. Status akun diatur lewat aksi terpisah. Lihat REC-11/`PRD-TBD-023`.

### 6.6 Notifications
- Notifikasi disimpan di server dan ditampilkan pada web application.
- Penjadwal sistem menjalankan pekerjaan pengingat dan pembersihan secara berkala.
- Pemicu MVP (`USER-DECIDED`, 2026-11-19):
  1. distribusi tugas akademik kepada setiap mahasiswa eligible, termasuk late enrollment;
  2. pengingat deadline tugas akademik H-1 untuk progres yang belum `Selesai` pada tugas yang masih terbuka dan belum diarsipkan;
  3. pengingat aktivitas belajar 60 menit sebelum `waktu_mulai` untuk aktivitas berstatus `Direncanakan` dan belum diarsipkan.
- Pengingat deadline tugas personal tidak termasuk MVP.
- Penerima adalah pengguna aktif; akun nonaktif atau profil berarsip tidak menerima notifikasi baru.
- Deduplication wajib mencegah notifikasi ganda untuk satu event/penerima. Unique key database adalah `(id_user, dedup_key)`.
- Retensi notifikasi 90 hari; cleanup terjadwal menghapus notifikasi yang lebih lama.
- Tidak ada preferensi notifikasi per pengguna pada MVP; tabel `notifikasi_preferensi` ditunda.
- Penerima hanya dapat membaca dan menandai notifikasi miliknya. Admin tidak dapat membaca isi notifikasi pengguna lain.
- Timezone tampilan `Asia/Jakarta`; penyimpanan waktu UTC (REC-13).
- Email dan browser push bukan bagian MVP.

### 6.7 Arsip dan pemulihan akun
- Admin dapat mengarsipkan akun Mahasiswa dan Guru/Dosen; tidak ada self-service archive.
- Arsip bersifat soft archive dan tidak menghapus riwayat.
- Mengarsipkan profil menetapkan `is_archived = true`, `tanggal_arsip`, dan menonaktifkan akun (`users.is_active = false`).
- Mahasiswa berarsip tidak dapat login, tidak dapat dienroll baru, dan tidak menerima distribusi progres baru; enrollment/progres yang sudah ada tetap tersimpan.
- Guru/Dosen hanya dapat diarsipkan jika tidak memiliki mata kuliah non-arsip. Mata kuliah harus dipindahkan ke dosen lain atau diarsipkan terlebih dahulu oleh Admin.
- Admin dapat memulihkan akun: `is_archived = false`, `tanggal_arsip = null`, dan akun diaktifkan kembali.
- Restore tidak membackfill progres untuk tugas akademik yang dibuat atau terlewat selama masa arsip; distribusi baru berlaku untuk event setelah restore.
- Identitas `npm`, `nip_guru`, dan `username` tetap immutable.

### 6.8 Holiday-Aware Study Planner & Sistem Pakar (`USER-DECIDED`)
- Mahasiswa memiliki halaman khusus **Study Planner (`/mahasiswa/study-planner`)** yang menggabungkan beban tugas pribadi & progres tugas akademik aktif dari MySQL dengan data **Hari Libur Nasional Indonesia** dari layanan publik eksternal **Nager.Date API** (`date.nager.at`).
- Respons API hari libur disimpan pada **Redis Cache selama 24 jam** dengan batas tunggu (*timeout*) **5 detik** dan URL *upstream* terkunci (*SSRF-safe*).
- Mesin **Sistem Pakar *Forward-Chaining* (`R1` s.d. `R6`)** menghitung skor urgensi (`0–100`), tingkat prioritas (`KRITIS`, `TINGGI`, `SEDANG`, `RENDAH`), durasi belajar yang disarankan, serta memajukan tanggal mulai belajar apabila tenggat tugas berbenturan dengan hari libur nasional atau akhir pekan.
- Jika layanan eksternal `Nager.Date` sedang gangguan/timeout, fitur tetap beroperasi dalam **mode degradasi terkelola (*graceful degradation*)** menggunakan perhitungan tugas internal dan memberi peringatan transparan di UI.
- Rekomendasi bersifat *human-in-the-loop*: mahasiswa meninjau saran dan menekan aksi untuk menjadwalkannya menjadi `AktivitasBelajar`.

## 7. Product journeys

### 7.1 Student registration and login
1. Pengunjung membuka halaman login.
2. Pengunjung memilih pendaftaran Mahasiswa.
3. Mengisi data registrasi yang diwajibkan.
4. Server memvalidasi data dan membuat akun/profile.
5. Pengguna login dengan username dan password.
6. Sistem membuat sesi pengguna yang aman dan mengarahkan ke dashboard Mahasiswa.

Field registrasi yang telah muncul dalam keputusan sebelumnya: NPM, nama lengkap, username, password. Konfirmasi ulang field wajib selain ini dan kebijakan NPM uniqueness tetap harus diverifikasi terhadap versi PRD final/DB.

### 7.2 Create personal task
1. Mahasiswa membuka Tugas.
2. Memilih Tambah Tugas.
3. Mengisi detail tugas.
4. Server memvalidasi ownership dan data.
5. Tugas tersimpan secara persisten di database server.
6. Daftar diperbarui.

### 7.3 Academic task distribution
1. Guru/Dosen memilih mata kuliah yang diampu.
2. Membuat tugas akademik dengan deadline dan prioritas.
3. Server memverifikasi kepemilikan mata kuliah.
4. Dalam transaksi, sistem menyimpan definisi tugas.
5. Sistem mengambil enrollment `Terdaftar` pada saat pembuatan.
6. Sistem membuat progress `Belum Dikerjakan` secara idempotent.
7. Sistem membuat notifikasi penerima tanpa duplikasi.
8. Dosen melihat ringkasan distribusi.

### 7.4 Late enrollment
1. Admin mendaftarkan mahasiswa ke mata kuliah.
2. Sistem mencari tugas akademik yang belum ditutup dan belum diarsipkan.
3. Sistem membuat progress yang belum ada.
4. Progress yang sudah ada tidak di-reset.
5. Satu notifikasi penugasan dibuat untuk setiap progres baru, dengan deduplication per penerima; progres yang sudah ada tidak memicu notifikasi baru.

### 7.5 Progress update
1. Mahasiswa membuka detail tugas akademik.
2. Sistem menampilkan definisi tugas read-only.
3. Mahasiswa memilih salah satu status yang tersedia.
4. Server memastikan progress adalah milik mahasiswa yang login.
5. Server memperbarui status dan aktor perubahan dalam transaksi.
6. Dosen dapat melihat perubahan pada monitoring.

### 7.6 Admin monitoring
1. Admin membuka modul monitoring.
2. Sistem hanya mengembalikan data tugas akademik dan progres yang diizinkan.
3. Tampilan read-only.
4. Tidak ada akses ke deskripsi tugas personal atau materi aktivitas belajar.

### 7.7 Admin archive and restore
1. Admin membuka detail akun Mahasiswa atau Guru/Dosen.
2. Admin memilih Arsipkan dan mengonfirmasi dampaknya.
3. Server memeriksa role, status resource, dan untuk dosen memastikan tidak ada mata kuliah non-arsip.
4. Server menetapkan flag arsip dan menonaktifkan akun dalam satu transaksi.
5. Riwayat enrollment, tugas, dan progres tetap tersimpan.
6. Admin dapat memulihkan akun; restore mengaktifkan akun tanpa membuat progres susulan.

## 8. Non-functional product requirements

- **Security:** autentikasi sesi server (`HttpOnly`, `SameSite=Lax`, `Secure` di produksi) & JWT Bearer terverifikasi, proteksi CSRF/Origin, hash password `bcryptjs` (cost factor `12`), *rate limiting* login (`5 percobaan/menit`) & integrasi API (`30 req/menit`), serta otorisasi 2 lapis (*Role Guard + Resource Policy*).
- **Privacy:** tugas personal, aktivitas belajar, dan rekomendasi *Study Planner* bersifat privat hanya bagi mahasiswa pemiliknya.
- **Performance & Availability (`PRD-TBD-020`):** waktu muat awal halaman `< 2,0 detik`, latensi p95 endpoint API internal `< 500 ms` (bebas N+1 query), batas tunggu API eksternal `5,0 detik` dengan cache Redis `24 jam`, serta target ketersediaan sistem (*uptime*) `99,5%`.
- **Usability & Accessibility:** antarmuka responsif untuk desktop (`1280px+`), tablet (`768px+`), dan mobile/Android (`360–390px` dengan *Bottom Navigation Bar* & *Extended FAB*), operasi penuh papan ketik, kontras Light & Dark tersinkronisasi, dan lulus `0 violations` **WCAG 2.2 AA**.
- **Compatibility:** mendukung peramban modern stabil Chrome/Edge `>= 123`, Firefox `>= 125`, dan Safari `>= 17.5`.
- **Maintainability & Integrity:** arsitektur *Next.js Full-Stack Modular Monolith*, transaksi `prisma.$transaction`, *foreign key* `RESTRICT`, *optimistic locking* `row_version`, dan *zero-data-loss migration*.
- **Observability:** *health check* terpadu (`/api/health` untuk App, MySQL 8.4, Redis 8), *structured JSON logging* dengan redaksi rahasia otomatis, serta pencatatan kegagalan *worker* BullMQ dan *backup* SHA-256.

## 9. Product constraints and exclusions

- Belum menyertakan paket instalasi aplikasi *native* Android (`.apk`/`.aab`) atau iOS (`.ipa`) pada repositori ini; pengalaman mobile dilayani melalui Web Responsif Mobile-First dan desain UI/UX Android `360×800dp` + endpoint REST JWT yang siap diintegrasikan.
- Tidak ada entri data offline atau sinkronisasi latar belakang tanpa internet.
- Tidak mencampur fitur penilaian angka (*gradebook*), unggah berkas pengumpulan tugas, atau *generative LLM* bebas; kecerdasan buatan yang disetujui pada baseline adalah **Sistem Pakar Deterministik *Forward-Chaining* (`R1–R6`)** pada modul Study Planner.
- Tidak ada akses bebas Admin terhadap konten pribadi mahasiswa.
- Tidak menggunakan microservices terdistribusi atau Kubernetes pada baseline VM tunggal OCI.

## 10. Keputusan produk yang telah dikunci (Decision Log)

| ID | Decision | Status Final |
|---|---|---|
| PRD-TBD-016 | Temporary password expiry and forced change | **LOCKED (2026-11-18):** TTL 72 jam + wajib ganti pada login pertama |
| PRD-TBD-017 | Personal task ownership transfer | **LOCKED (2026-12-14):** Tidak diizinkan di v2.2; kepemilikan melekat permanen pada pembuat |
| PRD-TBD-018 | Notification schedule, lead times, timezone and preferences | **LOCKED (2026-11-19):** Trigger §6.6; H-1 tenggat akademik; H-60m belajar; retensi 90 hari; scheduler 15m; `Asia/Jakarta` |
| PRD-TBD-019 | Browser session lifetime and token policy | **LOCKED (2026-12-14):** Stateful session `7200s` (2 jam, sliding `3600s`); multi-device diizinkan dan seluruh sesi dicabut seketika saat `is_active = false`; JWT Access `15m` & Refresh `7d` |
| PRD-TBD-020 | Numeric performance and availability targets | **LOCKED (2026-12-14):** Page load `< 2,0s`, API internal p95 `< 500ms`, upstream timeout `5s` + Redis cache `24h`, target uptime `99,5%` |
| PRD-TBD-021 | Behavior of progress updates after academic task closure | **LOCKED (2026-11-19):** Mahasiswa terkunci; dosen pengampu boleh koreksi dengan audit aktor; tugas berarsip terkunci untuk semua |
| PRD-TBD-022 | Enrollment status transition (`Ditolak`/`Dibatalkan`/`Selesai`) workflow | **LOCKED (2026-11-18):** Lihat §6.5 (`REC-04`) |
| PRD-TBD-023 | Admin-editable account fields for Mahasiswa and Guru/Dosen | **LOCKED (2026-11-18):** `nama_lengkap` saja (`REC-11`) |
| PRD-TBD-024 | Deadline nullability for personal tasks | **LOCKED (2026-11-18):** Wajib untuk tugas personal dan akademik (`REC-14`) |
| PRD-TBD-025 | Archive and restore workflow for Mahasiswa and Guru/Dosen | **LOCKED (2026-11-19):** Lihat §6.7 |

## 11. Jembatan sinkronisasi ke tahap SDLC berikutnya & prinsip penerimaan

| Tahap SDLC Berikutnya | Dokumen Rujukan | Kontrak Sinkronisasi dari Tahap 1 |
|---|---|---|
| **Tahap 2 — UI/UX Design** | `03_UI_UX_SPECIFICATION.md`, `04_DESIGN_SYSTEM.md`, `05_COMPONENT_LIBRARY.md` | Seluruh 4 peran, 41 rute App Router (termasuk Study Planner), aturan privasi tampilan, dan tema Light/Dark tersinkronisasi dipetakan ke Wireframe, Mockup Figma, dan Prototype Web + Android. |
| **Tahap 3 — System & Process Design** | `07_SYSTEM_ARCHITECTURE.md`, `08_API_SPECIFICATION.md`, `17_LAPORAN_INTEGRASI_API.md` | Matriks kewenangan §5 dan perjalanan produk §7 menjadi dasar Modular Monolith Policy Layer, kontrak REST API (Session + JWT), cache Redis, dan worker BullMQ. |
| **Tahap 4 — Database Design** | `06_DATABASE_DESIGN.md`, `prisma/schema.prisma` | Seluruh aturan bisnis §6 ditegakkan melalui 12 tabel domain 3NF + 3 tabel Better Auth, constraint `UNIQUE`, `RESTRICT`, dan `row_version`. |
| **Tahap 5–7 — Coding, QA & Deployment** | `src/`, `09_TESTING_STRATEGY.md`, `11_DEMO_DEPLOYMENT.md`, `13_TECHNICAL_REPORT.md` | Diverifikasi melalui Vitest (Unit & Integration), Playwright E2E + `axe-core` WCAG 2.2 AA, koleksi Bruno (72 request), dan manifest produksi VM OCI. |

Suatu kapabilitas produk dinyatakan diterima hanya apabila:
- aturan peran pengguna dan kepemilikan sumber dayanya eksplisit;
- validasi Zod dan otorisasi Policy di sisi server aktif;
- perubahan data tersimpan secara transaksional dan aman terhadap konflik konkurensi;
- kasus batas (*edge cases*) tercakup oleh pengujian otomatis;
- antarmuka mengomunikasikan status *loading, success, error, conflict, empty,* dan *disabled* secara aksesibel;
- keterlacakan (*traceability*) dari PRD → SRS → UI/API/DB → Test Case tercatat lengkap.
