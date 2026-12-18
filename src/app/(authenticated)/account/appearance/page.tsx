import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AppearanceForm } from '@/components/forms/AppearanceForm';
import { AppShell } from '@/components/layout/AppShell';
import { getServerSession } from '@/lib/session';
import { resolveThemeMode, THEME_COOKIE_NAME } from '@/lib/theme';

export default async function AccountAppearancePage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/login');
  }
  if (session.user.mustChangePassword) {
    redirect('/account/password');
  }

  const cookieStore = await cookies();
  const initialTheme = resolveThemeMode(cookieStore.get(THEME_COOKIE_NAME)?.value);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Pengaturan Tampilan"
      initialTheme={initialTheme}
    >
      <section className="app-card p-4" style={{ maxWidth: 540 }}>
        <h2 className="h5 fw-bold mb-3">Preferensi Tema</h2>
        <AppearanceForm initialTheme={initialTheme} />
        <div className="mt-3">
          <Link href="/account" className="small">
            Kembali ke profil akun
          </Link>
        </div>
      </section>
    </AppShell>
  );
}

