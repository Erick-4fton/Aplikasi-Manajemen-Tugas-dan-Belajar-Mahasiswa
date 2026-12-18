import { cookies } from 'next/headers';
import Link from 'next/link';
import { GuestLayout } from '@/components/layout/GuestLayout';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { resolveThemeMode, THEME_COOKIE_NAME } from '@/lib/theme';

export default async function HomePage() {
  const cookieStore = await cookies();
  const initialTheme = resolveThemeMode(cookieStore.get(THEME_COOKIE_NAME)?.value);

  return (
    <GuestLayout
      title="Aplikasi Manajemen Tugas dan Belajar"
      subtitle="Platform terpusat untuk tugas pribadi, tugas akademik, aktivitas belajar, dan monitoring."
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-wrap gap-2 mb-3">
        <StatusBadge label="Web & Mobile Responsive" variant="primary" icon="bi-phone" />
        <StatusBadge label="Light & Dark Sync" variant="success" icon="bi-check-circle" />
      </div>

      <div className="d-flex flex-column gap-2 mb-3">
        <div className="app-card-subtle p-2 px-3">
          <div className="small fw-semibold">Mahasiswa</div>
          <div className="small text-secondary">
            Kelola tugas pribadi, progres akademik, jadwal belajar, dan Sistem Pakar libur nasional.
          </div>
        </div>
        <div className="app-card-subtle p-2 px-3">
          <div className="small fw-semibold">Guru / Dosen &amp; Administrator</div>
          <div className="small text-secondary">
            Distribusi tugas akademik idempotent, koreksi progres, pengelolaan KRS, dan monitoring
            terjaga privasinya.
          </div>
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2">
        <Link href="/login" className="btn btn-primary btn-sm">
          <i className="bi bi-box-arrow-in-right me-1" aria-hidden="true" />
          Masuk
        </Link>
        <Link href="/register" className="btn btn-outline-primary btn-sm">
          <i className="bi bi-person-plus me-1" aria-hidden="true" />
          Daftar Mahasiswa
        </Link>
        <Link href="/api/health" className="btn btn-outline-secondary btn-sm">
          <i className="bi bi-heart-pulse me-1" aria-hidden="true" />
          Status Sistem
        </Link>
      </div>
    </GuestLayout>
  );
}
