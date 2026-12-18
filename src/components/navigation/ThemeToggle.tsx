'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  applyDocumentTheme,
  readDocumentTheme,
  subscribeThemeChanges,
  type ThemeMode,
} from '@/lib/theme';

export interface ThemeToggleProps {
  initialTheme?: ThemeMode;
}

export function ThemeToggle({ initialTheme = 'light' }: ThemeToggleProps) {
  const router = useRouter();
  const [theme, setTheme] = useState<ThemeMode>(initialTheme);

  useEffect(() => {
    const current = readDocumentTheme(initialTheme);
    setTheme(current);
    applyDocumentTheme(current, {
      persistCookie: false,
      persistStorage: false,
      emitEvent: false,
    });

    return subscribeThemeChanges((nextTheme) => {
      setTheme(nextTheme);
    });
  }, [initialTheme]);

  const handleToggle = () => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    applyDocumentTheme(nextTheme);
    router.refresh();
  };

  const label = theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap';

  return (
    <button
      type="button"
      className="app-icon-button"
      onClick={handleToggle}
      aria-label={label}
      aria-pressed={theme === 'dark'}
      title={label}
    >
      <i
        className={theme === 'dark' ? 'bi bi-sun-fill' : 'bi bi-moon-stars-fill'}
        aria-hidden="true"
      />
    </button>
  );
}
