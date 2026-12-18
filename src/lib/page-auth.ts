import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/session';
import { THEME_COOKIE_NAME, resolveThemeMode } from '@/lib/theme';
import type { UserRole } from '@/modules/auth/types';

export async function requirePageSession(allowedRoles?: readonly UserRole[]) {
  const [session, cookieStore] = await Promise.all([getServerSession(), cookies()]);

  if (!session || !session.user.isActive) {
    redirect('/login');
  }

  if (session.user.mustChangePassword) {
    redirect('/account/password');
  }

  if (allowedRoles && !allowedRoles.includes(session.user.role)) {
    redirect('/account');
  }

  const initialTheme = resolveThemeMode(cookieStore.get(THEME_COOKIE_NAME)?.value);
  return { session, initialTheme };
}

