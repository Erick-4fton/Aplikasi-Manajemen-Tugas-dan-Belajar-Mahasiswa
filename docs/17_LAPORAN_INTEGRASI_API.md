# 17 — LAPORAN INTEGRASI API & SISTEM PAKAR BELAJAR

## Aplikasi Manajemen Tugas dan Belajar Mahasiswa

| Metadata | Nilai |
|---|---|
| Document ID | DOC-17 |
| Tanggal | 1 Desember 2026 |
| Tech Stack | Next.js `15.5.29` (App Router), React `19.3.1`, TypeScript `5.9.3`, Node.js `22 LTS`, Prisma `7.10.1` + MySQL `8.4 LTS`, Redis `8.0.6`, Better Auth `1.7.29`, Zod `4.6.7` |
| Fitur Integrasi | **Holiday-Aware Study Planner** (API Eksternal `Nager.Date` + API Internal Next.js/Node.js + Redis Cache + Sistem Pakar `Forward-Chaining R1–R6`) |
| Output PDF | `docs/LAPORAN_INTEGRASI_API.pdf` |

---

## 1. Ringkasan Studi Kasus & Arsitektur Integrasi

Pada **Aplikasi Manajemen Tugas dan Belajar Mahasiswa**, mahasiswa sering mengalami bentrok antara tenggat tugas (*personal* maupun *akademik*) dengan hari libur nasional atau akhir pekan, serta kesulitan menentukan urutan prioritas belajar. Untuk mengatasi hal tersebut, dikembangkan fitur **Integrasi API Kalender Hari Libur Nasional Indonesia + Sistem Pakar Rekomendasi Prioritas Tugas & Jadwal Belajar**.

### Alur Pertukaran & Pemrosesan Data

```mermaid
flowchart LR
    UI["Client UI (/mahasiswa/study-planner)"] -->|"GET /api/mahasiswa/study-recommendations"| API2["Route Handler Next.js (Node.js)"]
    API2 -->|"requireRole(['mahasiswa']) + Rate Limit"| AUTH["Better Auth 1.7.29 + Redis 8"]
    API2 -->|"Query Tugas & Aktivitas Belajar"| DB[("MySQL 8.4 LTS (Prisma 7.10.1)")]
    API2 -->|"getIndonesianPublicHolidays()"| HOL["Holiday Service + Cache"]
    HOL -->|"Cek Cache (TTL 24 jam)"| RD[("Redis 8.0.6")]
    HOL -->|"HTTPS GET (Timeout 5s, SSRF-Safe)"| EXT["Nager.Date Public API\n/api/v3/PublicHolidays/{year}/ID"]
    API2 -->|"Evaluasi Aturan R1–R6"| EXP["Mesin Sistem Pakar\n(Forward-Chaining)"]
    EXP -->|"JSON Rekomendasi Terurut"| UI
```

---

## 2. Daftar Source Code Terkait

| Komponen | Lokasi File | Peran |
|---|---|---|
| **Skema Validasi Zod** | `src/modules/integrations/schemas.ts` | Validasi query `year` (`2000..2100`), `days` (`1..60`), `refresh`, serta kontrak JSON respons `Nager.Date`. |
| **Klien API Eksternal & Cache** | `src/modules/integrations/holidays.ts` | Mengambil data hari libur `ID` dari `date.nager.at` dengan URL *hardcoded*, `AbortSignal.timeout(5000)`, dan cache Redis 24 jam. |
| **Mesin Sistem Pakar** | `src/modules/integrations/expert-engine.ts` | Menjalankan inferensi *forward-chaining* 6 aturan (`R1`–`R6`) untuk menghitung `urgencyScore` (`0–100`), level urgensi, durasi belajar, dan pergeseran slot sebelum libur. |
| **Layanan Integrasi Internal** | `src/modules/integrations/service.ts` | Menggabungkan data tugas personal, progres akademik, dan aktivitas belajar milik Mahasiswa dari MySQL dengan data libur nasional (serta *graceful degradation*). |
| **Error & Rate Limiter** | `src/lib/errors.ts`, `src/lib/rate-limit.ts` | Menambahkan `UpstreamError` (`502`), `UpstreamTimeoutError` (`504`), dan `checkApiRateLimit` (`30 req/menit` di Redis). |
| **API Route Handlers** | `src/app/api/integrations/holidays/route.ts`, `src/app/api/mahasiswa/study-recommendations/route.ts` | Endpoint REST terproteksi sesi Better Auth + Role Guard + Zod + Rate Limiter. |
| **Antarmuka UI** | `src/app/(authenticated)/mahasiswa/study-planner/page.tsx`, `src/components/integrations/StudyPlannerClient.tsx`, `src/components/layout/SidebarNav.tsx` | Halaman `/mahasiswa/study-planner` dengan *human-in-the-loop* (tautan ke pembuatan `AktivitasBelajar`). |
| **Pengujian Otomatis** | `tests/unit/api-integration-expert.test.ts`, `tests/integration/api-integration-holidays.test.ts` | Unit test aturan Sistem Pakar `R1`–`R6` dan integration test 4 skenario (sukses + gagal). |

---

## 3. Dokumentasi API (URL, Method, Parameter & Contoh JSON)

### 3.1 `GET /api/integrations/holidays`
Mengambil daftar hari libur nasional Indonesia dari **Nager.Date Public Holidays API** dengan cache Redis 24 jam.

- **URL:** `/api/integrations/holidays`
- **Method:** `GET`
- **Autentikasi:** Wajib login (Cookie sesi Better Auth; semua role terautentikasi).
- **Rate Limit:** 30 request / 60 detik per user (`Redis INCR/EXPIRE`).
- **Query Parameters:**
  - `year` (opsional, integer `2000–2100`, default tahun WIB saat ini, mis. `2026`).
  - `refresh` (opsional, `'true' | '1' | 'false' | '0'`, default `false`) untuk melewati cache Redis.

**Contoh Request:**
```http
GET /api/integrations/holidays?year=2026 HTTP/1.1
Cookie: better-auth.session_token=<token>
```

**Contoh Response Sukses (`200 OK`, hasil eksekusi live):**
```json
{
  "data": {
    "countryCode": "ID",
    "year": 2026,
    "source": "cache",
    "cachedAt": "2026-12-01T07:43:23.016Z",
    "total": 8,
    "holidays": [
      {
        "date": "2026-01-01",
        "localName": "Tahun Baru Masehi",
        "name": "New Year's Day",
        "countryCode": "ID",
        "global": true,
        "types": ["Public"]
      },
      {
        "date": "2026-12-25",
        "localName": "Hari Raya Natal",
        "name": "Christmas Day",
        "countryCode": "ID",
        "global": true,
        "types": ["Public"]
      }
    ]
  }
}
```

### 3.2 `GET /api/mahasiswa/study-recommendations`
Menggabungkan beban tugas mahasiswa dari MySQL dengan data libur nasional menggunakan mesin **Sistem Pakar `R1`–`R6`**.

- **URL:** `/api/mahasiswa/study-recommendations`
- **Method:** `GET`
- **Autentikasi & Otorisasi:** Wajib login dengan role `mahasiswa` (`403 Forbidden` untuk role `guru_dosen`/`admin`).
- **Query Parameters:**
  - `year` (opsional, integer `2000–2100`, default tahun WIB saat ini).
  - `days` (opsional, integer `1–60`, default `14`) untuk jendela hari libur terdekat.

**Contoh Response Sukses (`200 OK`, hasil eksekusi live):**
```json
{
  "data": {
    "generatedAt": "2026-12-01T07:43:24.924Z",
    "year": 2026,
    "horizonDays": 30,
    "holidaySyncStatus": "ok",
    "holidaySyncWarning": null,
    "holidaySource": "cache",
    "summary": {
      "totalActiveTasks": 2,
      "criticalCount": 1,
      "highCount": 1,
      "holidayConflictCount": 1,
      "plannedStudyCount": 0
    },
    "upcomingHolidays": [
      {
        "date": "2026-12-25",
        "localName": "Hari Raya Natal",
        "name": "Christmas Day",
        "countryCode": "ID",
        "global": true,
        "types": ["Public"]
      }
    ],
    "rulesReference": [
      { "code": "R1_OVERDUE_OR_TODAY", "weight": 45 },
      { "code": "R2_DEADLINE_URGENCY", "weight": 30 },
      { "code": "R3_ACADEMIC_WEIGHT", "weight": 15 },
      { "code": "R4_PRIORITY_LEVEL", "weight": 20 },
      { "code": "R5_HOLIDAY_CONFLICT", "weight": 12 },
      { "code": "R6_NO_STUDY_PLAN", "weight": 8 }
    ]
  }
}
```

### 3.3 Contoh Response Kondisi Gagal (`422`, `401`, `403`, `502`, `504`)

```json
// 422 VALIDATION_ERROR (?year=1800)
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Input tidak valid.",
    "fields": { "year": ["Tahun minimal 2000."] }
  }
}

// 401 UNAUTHENTICATED (tanpa sesi login)
{
  "error": {
    "code": "UNAUTHENTICATED",
    "message": "Autentikasi diperlukan untuk mengakses resource ini."
  }
}

// 502 UPSTREAM_ERROR / 504 UPSTREAM_TIMEOUT (kegagalan API eksternal)
{
  "error": {
    "code": "UPSTREAM_ERROR",
    "message": "Layanan kalender hari libur merespons status HTTP 500."
  }
}
```

---

## 4. Bukti Pengujian (4 Skenario) & Demonstrasi

| Skenario | Kondisi Uji | Hasil Terobservasi | Status |
|---|---|---|---|
| **Skenario 1 (Sukses)** | `GET /api/integrations/holidays?year=2026&refresh=true` diikuti request ke-2 tanpa `refresh` | Request 1 `source: "upstream"` (`8` hari libur `ID`), Request 2 `source: "cache"` dari Redis (`200 OK`) | **Lulus** |
| **Skenario 2 (Sukses)** | `GET /api/mahasiswa/study-recommendations?year=2026&days=30` & render UI `/mahasiswa/study-planner` | Mengembalikan ringkasan tugas + skor urgensi & aturan pakar (`200 OK`); UI tampil normal di Light & Dark mode | **Lulus** |
| **Skenario 3 (Gagal — Validasi & Otorisasi)** | Tanpa login (`401`), `year=1800` (`422`), dan akses oleh `dosen1` (`403`) | Ketiga permintaan ditolak dengan kode status & envelope error JSON terstruktur | **Lulus** |
| **Skenario 4 (Gagal — Upstream Error & Timeout)** | Upstream HTTP `500` (`502 UPSTREAM_ERROR`), `TimeoutError` (`504 UPSTREAM_TIMEOUT`), & mode degradasi pada planner | Error ditangani bersih tanpa *crash*; `/api/mahasiswa/study-recommendations` tetap berjalan dalam mode `degraded` | **Lulus** |

Bukti screenshot demonstrasi tersimpan di:
- `bukti/api-integration/01-study-planner-light.png`
- `bukti/api-integration/02-study-planner-dark.png`
- `bukti/api-integration/03-api-scenarios-evidence.png`

---

## 5. Keamanan API & Penanganan Error

1. **Pencegahan SSRF (*Server-Side Request Forgery*):** URL upstream dikunci konstan pada `https://date.nager.at/api/v3/PublicHolidays/{year}/ID` dan `year` divalidasi integer `2000–2100` oleh Zod; pengguna tidak dapat menyuntikkan host/URL lain.
2. **Autentikasi, RBAC & Isolasi Privasi:** Seluruh endpoint dilindungi `requireAuth` / `requireRole(['mahasiswa'])` berbasis sesi database MySQL (`auth_sessions`) dan query selalu difilter dengan `actor.mahasiswaId`.
3. **Rate Limiting & Timeout:** `checkApiRateLimit` membatasi maksimal `30 request/menit` per user di Redis, dan panggilan `fetch()` ke API eksternal dibatasi `AbortSignal.timeout(5000)` agar server Node.js tidak tergantung (*hang*).
4. **Redaksi Log & Error Envelope Aman:** Error internal/upstream dicatat lewat `logger` terstruktur dan dikembalikan dalam format `{ error: { code, message } }` tanpa membocorkan stack trace ke klien.

---

## 6. Dokumentasi Prompt AI, Hasil Analisis & Verifikasi Mandiri

- **Ringkasan Prompt AI yang Digunakan:**
  1. Merancang integrasi API eksternal publik tanpa API key yang relevan dengan aplikasi manajemen tugas mahasiswa (`Nager.Date Public Holidays API`) dan mengombinasikannya dengan *rule-based expert system* di Node.js.
  2. Menghasilkan modul `schemas.ts`, `holidays.ts`, `expert-engine.ts`, `service.ts`, route handlers, komponen UI Light/Dark, serta skenario unit & integration test (sukses & gagal).
- **Hasil Analisis & Koreksi Mandiri:**
  - Pada awal kompilasi TypeScript, halaman `/mahasiswa/study-planner/page.tsx` sempat memanggil helper guard yang keliru (`@/modules/auth/page-guard`). Melalui verifikasi mandiri terhadap halaman mahasiswa eksisting (`study-activities/page.tsx`), helper diperbaiki menjadi `requirePageSession(['mahasiswa'])` dari `@/lib/page-auth` yang dibungkus `<AppShell>`.
  - Seluruh aturan Sistem Pakar `R1`–`R6`, validasi Zod, error upstream (`502`/`504`), dan skenario integrasi diverifikasi ulang menggunakan Vitest unit (`9/9` file lulus), Vitest integration (`4/4` skenario integrasi API lulus terhadap `date.nager.at` live, Redis, dan MySQL), `next build`, serta Playwright Chromium screenshot live.

