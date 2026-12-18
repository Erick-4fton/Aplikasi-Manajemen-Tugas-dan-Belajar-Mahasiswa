import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/forms/LoginForm';
import { GuestLayout } from '@/components/layout/GuestLayout';
import { getServerSession } from '@/lib/session';
import { resolveThemeMode, THEME_COOKIE_NAME } from '@/lib/theme';
import { ROLE_HOME_PATHS } from '@/modules/auth/types';

export default async function LoginPage() {
  const session = await getServerSession();
  if (session) {
    redirect(
      session.user.mustChangePassword
        ? '/account/password'
        : ROLE_HOME_PATHS[session.user.role]
    );
  }

  const cookieStore = await cookies();
  const initialTheme = resolveThemeMode(cookieStore.get(THEME_COOKIE_NAME)?.value);

  return (
    <GuestLayout
      title="Masuk ke Akun"
      subtitle="Gunakan username dan password yang terdaftar."
      initialTheme={initialTheme}
    >
      <LoginForm />
    </GuestLayout>
  );
}

