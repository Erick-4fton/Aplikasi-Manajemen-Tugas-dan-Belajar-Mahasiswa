import Link from 'next/link';
import type { ReactNode } from 'react';
import { ThemeToggle } from '@/components/navigation/ThemeToggle';
import type { ThemeMode } from '@/lib/theme';

export interface GuestLayoutProps {
  title: string;
  subtitle?: string;
  initialTheme?: ThemeMode;
  children: ReactNode;
}

export function GuestLayout({
  title,
  subtitle,
  initialTheme = 'light',
  children,
}: GuestLayoutProps) {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Lewati ke konten utama
      </a>
      <div className="app-guest align-items-center">
        <div className="app-guest-card">
          <header className="d-flex align-items-center justify-content-between mb-3">
            <Link href="/" className="app-brand fs-5 d-inline-flex align-items-center gap-2">
              <i className="bi bi-journal-check" aria-hidden="true" />
              <span>Manajemen Tugas</span>
            </Link>
            <ThemeToggle initialTheme={initialTheme} />
          </header>

          <main id="main-content" className="app-card p-4 shadow-sm">
            <h1 className="h3 fw-bold mb-1">{title}</h1>
            {subtitle ? (
              <p className="text-secondary small mb-3">{subtitle}</p>
            ) : null}
            {children}
          </main>
        </div>
      </div>
    </>
  );
}

