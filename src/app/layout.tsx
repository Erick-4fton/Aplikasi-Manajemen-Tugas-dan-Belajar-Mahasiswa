import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { resolveThemeMode, THEME_COOKIE_NAME } from '@/lib/theme';
import '@/styles/globals.css';

export const metadata: Metadata = {
  title: 'Aplikasi Manajemen Tugas dan Belajar Mahasiswa',
  description: 'Sistem manajemen tugas, aktivitas belajar, dan monitoring akademik mahasiswa.',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const cookieStore = await cookies();
  const theme = resolveThemeMode(cookieStore.get(THEME_COOKIE_NAME)?.value);

  return (
    <html
      lang="id"
      data-theme={theme}
      data-bs-theme={theme}
      style={{ colorScheme: theme }}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content={theme} />
      </head>
      <body>{children}</body>
    </html>
  );
}
