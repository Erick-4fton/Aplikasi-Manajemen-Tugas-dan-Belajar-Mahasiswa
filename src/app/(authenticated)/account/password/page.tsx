import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { TemporaryPasswordAlert } from '@/components/feedback/TemporaryPasswordAlert';
import { UpdatePasswordForm } from '@/components/forms/UpdatePasswordForm';
import { AppShell } from '@/components/layout/AppShell';
import { LogoutButton } from '@/components/navigation/LogoutButton';
import { getServerSession } from '@/lib/session';
import { resolveThemeMode, THEME_COOKIE_NAME } from '@/lib/theme';

export default async function AccountPasswordPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/login');
  }

  const cookieStore = await cookies();
  const initialTheme = resolveThemeMode(cookieStore.get(THEME_COOKIE_NAME)?.value);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Ubah Password"
      initialTheme={initialTheme}
    >
      {session.user.mustChangePassword ? <TemporaryPasswordAlert /> : null}

      <section className="app-card p-4" style={{ maxWidth: 540 }}>
        <div className="d-flex align-items-center justify-content-between mb-3">
          <h2 className="h5 fw-bold mb-0">Pembaruan Password</h2>
          <LogoutButton />
        </div>
        <UpdatePasswordForm />
        {!session.user.mustChangePassword ? (
          <div className="mt-3">
            <Link href="/account" className="small">
              Kembali ke profil akun
            </Link>
          </div>
        ) : null}
      </section>
    </AppShell>
  );
}

