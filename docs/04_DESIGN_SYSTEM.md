# 04 — DESIGN SYSTEM

| Metadata | Value |
|---|---|
| Document ID | DOC-04 |
| Version | 2.2.0 |
| Status | Approved & Synchronized Baseline — SDLC Stage 2 (v2.2.0) |
| Platform | Responsive Web & Mobile/Android Token Parity |
| UI/CSS stack | React `19.3.1` + Next.js `15.5.29` + Bootstrap `5.3.9` + Bootstrap Icons `1.13.2` + CSS Custom Properties (`data-theme` & `data-bs-theme`) |

## 1. Purpose

Menetapkan aturan visual konsisten untuk seluruh halaman web React/Next.js. Design System tidak menentukan business rules atau hak akses; rujukan tetap PRD dan SRS.

## 2. Design principles

- Modern, minimal, academic productivity.
- Hierarki informasi jelas.
- Netral dan tidak ramai.
- Responsive.
- Accessible.
- Komponen konsisten pada seluruh role.
- Light dan Dark theme memiliki makna dan kontras yang setara.

## 3. Technology alignment

- **Next.js `15.5.29` (App Router) + React `19.3.1` + TypeScript `5.9.3`** sebagai penyusun markup UI (Server & Client Components).
- **Bootstrap `5.3.9` (`5.x`)** CSS utilities dan komponen styling sebagai baseline CSS framework (`USER-DECIDED`, REC-15), diimpor melalui stylesheet global Next.js.
- **Bootstrap Icons `1.13.2`** (`^1.13.2`) untuk set ikon konsisten.
- Gunakan Bootstrap utilities dan CSS custom properties sebelum menulis CSS khusus.
- Interaksi dinamis (modal, offcanvas, dropdown, theme toggle) ditangani oleh **React state** dan event handler yang aksesibel—hindari manipulasi DOM langsung dengan `bootstrap.js` agar tidak berbenturan dengan React hydration.

## 4. Color tokens

Nilai berikut dipertahankan dari baseline Phase 2 (`PROPOSED`). Validasi contrast ratio wajib tetap 0 violation pada Light dan Dark theme.

### Light
| Token | Value | Usage |
|---|---|---|
| `--app-bg` | `#F8FAFC` | Latar halaman |
| `--surface` | `#FFFFFF` | Card/panel |
| `--surface-muted` | `#F1F5F9` | Area sekunder |
| `--text-primary` | `#0F172A` | Teks utama |
| `--text-secondary` | `#475569` | Teks pendukung |
| `--border` | `#E2E8F0` | Border/divider |
| `--primary` | `#2563EB` | Aksi utama |
| `--success` | `#15803D` | Keberhasilan |
| `--warning` | `#B45309` | Peringatan |
| `--danger` | `#B91C1C` | Kesalahan/destruktif |
| `--info` | `#0369A1` | Informasi |

### Dark
| Token | Value | Usage |
|---|---|---|
| `--app-bg` | `#0F172A` | Latar halaman |
| `--surface` | `#1E293B` | Card/panel |
| `--surface-muted` | `#334155` | Area sekunder |
| `--text-primary` | `#F8FAFC` | Teks utama |
| `--text-secondary` | `#CBD5E1` | Teks pendukung |
| `--border` | `#475569` | Border/divider |
| `--primary` | `#60A5FA` | Aksi utama |
| `--success` | `#4ADE80` | Keberhasilan |
| `--warning` | `#FBBF24` | Peringatan |
| `--danger` | `#F87171` | Kesalahan/destruktif |
| `--info` | `#7DD3FC` | Informasi |

### Semantic state mapping
| State | Label |
|---|---|
| Task priority | Rendah / Sedang / Tinggi |
| Task status | Belum Dikerjakan / Sedang Dikerjakan / Selesai |
| Study status | Direncanakan / Sedang Berlangsung / Selesai |
| Enrollment | Terdaftar / Ditolak / Dibatalkan / Selesai |
| Archive | Diarsipkan |
| Academic task | Terbuka / Ditutup |

Warna semantic hanya alat bantu; label harus selalu tersedia.

## 5. Typography

Font stack: system UI sans-serif (`--bs-font-sans-serif`).

| Token | Size | Weight | Usage |
|---|---:|---|---|
| Display | 2rem | 700 | Heading utama terbatas |
| H1 | 1.75rem | 700 | Judul halaman |
| H2 | 1.375rem | 600 | Section |
| H3 | 1.125rem | 600 | Card heading |
| Body | 1rem | 400 | Konten |
| Body small | .875rem | 400 | Metadata |
| Label | .875rem | 600 | Form labels |
| Caption | .75rem | 400 | Keterangan sekunder |

Gunakan `rem` dan biarkan browser zoom bekerja. Jangan mengunci font scaling.

## 6. Spacing and layout

Base spacing unit: 4px.
- 4px: micro gap.
- 8px: compact gap.
- 12px: dense group.
- 16px: standard control/card spacing.
- 24px: section spacing.
- 32px: major section separation.
- 48px: large page separation.

Page layout:
- Desktop (`>= 992px`): sidebar (`264px`) + header (`64px`) + content (`max-width: 1200px`).
- Mobile (`< 992px`): `MobileBottomNav` 4 destinasi di bawah viewport + `Extended FAB` (`.app-mobile-fab`) + React offcanvas/drawer navigation untuk menu lengkap + konten satu kolom / grid KPI 2×2 (`col-6`).
- Forms: single column on narrow viewport; optional two columns on wide viewport for independent fields.
- Tables & Lists: kartu terstruktur (`.app-card-subtle`) pada dashboard atau `.table-responsive` wrapper di dalam `.app-card`.
- Avoid fixed heights for content-heavy panels.

## 7. Shape, border, elevation

Radii:
- Small: `4px` (`--app-radius-sm`)
- Standard: `8px` (`--app-radius`)
- Large: `12px` (`--app-radius-lg`)
- Pill: `999px` only for compact badges.

Prefer subtle borders and restrained shadows. Avoid excessive nested cards and heavy elevation.

## 8. Iconography

Bootstrap Icons (`bootstrap-icons`) digunakan secara konsisten. Icon-only actions require `aria-label` dan `title`/tooltip yang sesuai. Do not use icon color alone to communicate meaning.

## 9. Component states

Every interactive React component must define:
- default;
- hover (pointer devices);
- focus-visible;
- active;
- disabled;
- loading (`aria-busy` / disabled submit) where applicable;
- invalid (`aria-invalid`) where applicable.

Focus ring (`2px solid var(--primary)`) must remain visible in both themes.

## 10. Light/Dark theme synchronization

User decision: both Light and Dark themes (`USER-DECIDED`, REC-10), disinkronkan penuh dari SSR hingga interaksi client dan native browser controls:

- **Single Source of Truth (`src/lib/theme.ts`):**
  - `applyDocumentTheme()` menyinkronkan secara atomik atribut `data-theme`, `data-bs-theme` (native Bootstrap 5.3 dark mode), properti CSS `documentElement.style.colorScheme`, `<meta name="color-scheme">`, cookie `theme` (`SameSite=Lax`, 1 tahun), serta `localStorage` (`app-theme`).
  - `subscribeThemeChanges()` menghubungkan `CustomEvent('app:theme-change')`, `MutationObserver` pada `<html>`, dan event `storage` lintas tab sehingga `ThemeToggle` di header dan `AppearanceForm` di `/account/appearance` selalu sinkron seketika.
- **SSR Bebas FOUC (`src/app/layout.tsx`):** Root Layout membaca cookie `theme` di server dan langsung merender `<html lang="id" data-theme={theme} data-bs-theme={theme} style={{ colorScheme: theme }}>` beserta `<meta name="color-scheme" content={theme} />`.
- **CSS Tokens (`src/styles/tokens.css`):** Mendeklarasikan variabel aplikasi (`--app-bg`, `--surface`, `--surface-muted`, `--text-primary`, `--text-secondary`, `--border`, `--primary`, dll.) sekaligus memetakan `--bs-body-*`, `--bs-secondary-*`, `--bs-tertiary-*`, dan `--bs-primary-rgb` pada selector `[data-theme]` maupun `[data-bs-theme]`.
- Theme switch tidak pernah mengubah data bisnis maupun hak akses pengguna.

## 11. Accessibility

- Target WCAG 2.2 AA (`0 violation` pada audit `@axe-core/playwright`).
- Ensure text contrast pada elemen `.table`, `.btn-outline-*`, link, dan nav aktif di Light & Dark mode.
- Do not convey status using color alone.
- Keyboard access for navigation, menus, forms, dialogs (`Escape` & focus management).
- Respect `prefers-reduced-motion: reduce`.
- Use semantic HTML landmarks (`<header>`, `<nav>`, `<main id="main-content">`, `<footer>`) and skip link.
- Tables need proper `<thead>`, `<th scope="col">`, and captions where appropriate.

## 12. CSS organization

```text
src/styles/
├── globals.css       # Entry point: bootstrap.min.css, bootstrap-icons.css, tokens, layout, components
├── tokens.css        # CSS Custom Properties Light/Dark, color-scheme & Bootstrap 5.3 variable mappings
├── layout.css        # .app-shell, .app-sidebar, .app-header, .app-content, .app-bottom-nav, .app-guest, .skip-link
└── components.css    # .app-card, .app-card-subtle, .app-filter-pill, .app-mobile-fab, .app-theme-choice, .app-neutral-badge, .table, .btn-outline-*, focus-visible
```

## 13. Keputusan Desain yang Telah Dikunci

- **Palet & Aksen Warna:** Slate neutral surfaces (`#F8FAFC`/`#FFFFFF` pada Light; `#0F172A`/`#1E293B` pada Dark) dengan aksen utama biru akademik (`#2563EB` Light / `#60A5FA` teks & outline Dark, tombol solid tetap `#2563EB` dengan teks `#FFFFFF` demi rasio kontras AA).
- **Tipografi:** System UI sans-serif (`Segoe UI`, `Roboto`, `Noto Sans`, sans-serif) dengan padanan `Roboto` pada token Figma.
- **Penyimpanan Tema:** Cookie HTTP (`theme`) + sinkronisasi `localStorage` untuk konsistensi SSR tanpa menambah tabel database di luar 12 tabel domain.
- **Standar Konformitas Aksesibilitas:** **WCAG 2.2 Level AA** terverifikasi otomatis melalui `@axe-core/playwright` (`0 violations`).
