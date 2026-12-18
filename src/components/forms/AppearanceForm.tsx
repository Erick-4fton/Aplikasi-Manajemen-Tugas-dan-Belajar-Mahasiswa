'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import {
  applyDocumentTheme,
  readDocumentTheme,
  subscribeThemeChanges,
  type ThemeMode,
} from '@/lib/theme';

export interface AppearanceFormProps {
  initialTheme: ThemeMode;
}

export function AppearanceForm({ initialTheme }: AppearanceFormProps) {
  const router = useRouter();
  const [theme, setTheme] = useState<ThemeMode>(initialTheme);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setTheme(readDocumentTheme(initialTheme));
    return subscribeThemeChanges((nextTheme) => {
      setTheme(nextTheme);
    });
  }, [initialTheme]);

  const handleSelectTheme = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    setStatusMessage(null);
    applyDocumentTheme(nextTheme);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/account/appearance', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ theme }),
      });

      if (!response.ok) {
        setStatusMessage('Gagal menyimpan preferensi tampilan.');
        setSubmitting(false);
        return;
      }

      applyDocumentTheme(theme);
      setStatusMessage('Preferensi tema berhasil disimpan.');
      setSubmitting(false);
      router.refresh();
    } catch {
      setStatusMessage('Tidak dapat terhubung ke server.');
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {statusMessage ? (
        <div className="alert alert-info py-2 small" role="status">
          {statusMessage}
        </div>
      ) : null}

      <fieldset className="mb-3">
        <legend className="form-label fw-semibold h6 mb-1">Pilih Tema Antarmuka</legend>
        <p className="small text-secondary mb-3">
          Tersinkronisasi langsung dengan tombol tema di header, komponen Bootstrap, dan kontrol
          sistem browser.
        </p>

        <div className="d-flex flex-column gap-2">
          <div className={`app-theme-choice${theme === 'light' ? ' is-selected' : ''}`}>
            <input
              id="theme-light"
              name="theme"
              type="radio"
              className="form-check-input mt-1 flex-shrink-0"
              value="light"
              checked={theme === 'light'}
              onChange={() => handleSelectTheme('light')}
              disabled={submitting}
            />
            <div className="flex-grow-1">
              <label htmlFor="theme-light" className="form-check-label fw-semibold d-block">
                <i className="bi bi-sun-fill me-1" aria-hidden="true" />
                Light Mode (Terang)
              </label>
              <span className="small text-secondary d-block">
                Latar cerah kontras tinggi untuk pencahayaan siang hari dan ruang kelas.
              </span>
            </div>
          </div>

          <div className={`app-theme-choice${theme === 'dark' ? ' is-selected' : ''}`}>
            <input
              id="theme-dark"
              name="theme"
              type="radio"
              className="form-check-input mt-1 flex-shrink-0"
              value="dark"
              checked={theme === 'dark'}
              onChange={() => handleSelectTheme('dark')}
              disabled={submitting}
            />
            <div className="flex-grow-1">
              <label htmlFor="theme-dark" className="form-check-label fw-semibold d-block">
                <i className="bi bi-moon-stars-fill me-1" aria-hidden="true" />
                Dark Mode (Gelap)
              </label>
              <span className="small text-secondary d-block">
                Permukaan slate gelap yang nyaman di mata untuk sesi belajar malam hari.
              </span>
            </div>
          </div>
        </div>
      </fieldset>

      <button
        type="submit"
        className="btn btn-primary"
        disabled={submitting}
        aria-busy={submitting}
      >
        {submitting ? 'Menyimpan...' : 'Simpan Preferensi'}
      </button>
    </form>
  );
}
