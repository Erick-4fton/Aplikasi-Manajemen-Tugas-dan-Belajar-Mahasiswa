import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { RegisterForm } from '@/components/forms/RegisterForm';
import { GuestLayout } from '@/components/layout/GuestLayout';
import { getServerSession } from '@/lib/session';
import { resolveThemeMode, THEME_COOKIE_NAME } from '@/lib/theme';
import { ROLE_HOME_PATHS } from '@/modules/auth/types';

export default async function RegisterPage() {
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
      title="Registrasi Mahasiswa"
      subtitle="Buat akun baru untuk mengelola tugas dan aktivitas belajar."
      initialTheme={initialTheme}
    >
      <RegisterForm />
    </GuestLayout>
  );
}

