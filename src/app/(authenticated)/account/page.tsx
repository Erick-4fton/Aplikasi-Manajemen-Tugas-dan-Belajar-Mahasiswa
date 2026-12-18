import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { AppShell } from '@/components/layout/AppShell';
import { LogoutButton } from '@/components/navigation/LogoutButton';
import { getServerSession } from '@/lib/session';
import { resolveThemeMode, THEME_COOKIE_NAME } from '@/lib/theme';
import { getAccountProfile } from '@/modules/auth/service';

export default async function AccountPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/login');
  }
  if (session.user.mustChangePassword) {
    redirect('/account/password');
  }

  const [profile, cookieStore] = await Promise.all([
    getAccountProfile(session.user),
    cookies(),
  ]);
  const initialTheme = resolveThemeMode(cookieStore.get(THEME_COOKIE_NAME)?.value);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Akun & Profil"
      initialTheme={initialTheme}
    >
      <section className="app-card p-4 mb-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div>
            <h2 className="h5 fw-bold mb-1">{session.user.namaLengkap}</h2>
            <p className="text-secondary small mb-0">@{profile.username}</p>
          </div>
          <div className="d-flex align-items-center gap-2">
            <StatusBadge
              label={profile.is_active ? 'Aktif' : 'Nonaktif'}
              variant={profile.is_active ? 'success' : 'danger'}
            />
            <LogoutButton />
          </div>
        </div>

        <dl className="row mb-0 small">
          <dt className="col-sm-3 text-secondary">Peran</dt>
          <dd className="col-sm-9">{profile.role}</dd>

          {profile.mahasiswa ? (
            <>
              <dt className="col-sm-3 text-secondary">NPM</dt>
              <dd className="col-sm-9">{profile.mahasiswa.npm}</dd>
            </>
          ) : null}

          {profile.guruDosen ? (
            <>
              <dt className="col-sm-3 text-secondary">NIP</dt>
              <dd className="col-sm-9">{profile.guruDosen.nip_guru}</dd>
            </>
          ) : null}
        </dl>
      </section>

      <div className="d-flex flex-wrap gap-2">
        <Link href="/account/password" className="btn btn-outline-primary btn-sm">
          <i className="bi bi-key me-1" aria-hidden="true" />
          Ubah Password
        </Link>
        <Link href="/account/appearance" className="btn btn-outline-secondary btn-sm">
          <i className="bi bi-palette me-1" aria-hidden="true" />
          Pengaturan Tampilan
        </Link>
      </div>
    </AppShell>
  );
}

