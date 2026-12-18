'use client';

import Link from 'next/link';
import { type ReactNode, useEffect, useState } from 'react';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { SidebarNav } from '@/components/layout/SidebarNav';
import { ThemeToggle } from '@/components/navigation/ThemeToggle';
import type { ThemeMode } from '@/lib/theme';
import { ROLE_HOME_PATHS, type UserRole } from '@/modules/auth/types';

export interface AppShellProps {
  role: UserRole;
  userName: string;
  pageTitle: string;
  initialTheme?: ThemeMode;
  children: ReactNode;
}

const ROLE_LABELS: Record<UserRole, string> = {
  mahasiswa: 'Mahasiswa',
  guru_dosen: 'Guru / Dosen',
  admin: 'Admin',
};

export function AppShell({
  role,
  userName,
  pageTitle,
  initialTheme = 'light',
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const homeHref = ROLE_HOME_PATHS[role];

  return (
    <>
      <a className="skip-link" href="#main-content">
        Lewati ke konten utama
      </a>
      <div className="app-shell d-flex">
        <aside className="app-sidebar d-none d-lg-flex flex-column p-3">
          <Link
            href={homeHref}
            className="app-brand fs-5 d-flex align-items-center gap-2 px-2 py-2 mb-3"
          >
            <i className="bi bi-journal-check" aria-hidden="true" />
            <span>Manajemen Tugas</span>
          </Link>
          <SidebarNav role={role} />
        </aside>

        {mobileMenuOpen ? (
          <>
            <div
              className="app-mobile-drawer-backdrop d-lg-none"
              aria-hidden="true"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside
              className="app-mobile-drawer p-3 d-lg-none"
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi mobile"
            >
              <div className="d-flex align-items-center justify-content-between mb-3">
                <Link
                  href={homeHref}
                  className="app-brand fs-5 d-flex align-items-center gap-2"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <i className="bi bi-journal-check" aria-hidden="true" />
                  <span>Manajemen Tugas</span>
                </Link>
                <button
                  type="button"
                  className="app-icon-button"
                  aria-label="Tutup menu navigasi"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <i className="bi bi-x-lg" aria-hidden="true" />
                </button>
              </div>
              <SidebarNav role={role} onNavigate={() => setMobileMenuOpen(false)} />
            </aside>
          </>
        ) : null}

        <div className="app-main flex-grow-1 d-flex flex-column">
          <header className="app-header d-flex align-items-center justify-content-between px-3 px-lg-4">
            <div className="d-flex align-items-center gap-2 min-w-0">
              <button
                type="button"
                className="app-icon-button d-lg-none"
                aria-label="Buka menu navigasi"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen(true)}
              >
                <i className="bi bi-list" aria-hidden="true" />
              </button>
              <h1 className="h5 mb-0 text-truncate">{pageTitle}</h1>
            </div>

            <div className="d-flex align-items-center gap-2">
              <span className="badge text-bg-secondary d-none d-sm-inline-block">
                {ROLE_LABELS[role]}
              </span>
              <span className="small text-secondary d-none d-md-inline">{userName}</span>
              <ThemeToggle initialTheme={initialTheme} />
            </div>
          </header>

          <main id="main-content" className="app-content mx-auto">
            {children}
          </main>

          <MobileBottomNav role={role} />
        </div>
      </div>
    </>
  );
}

