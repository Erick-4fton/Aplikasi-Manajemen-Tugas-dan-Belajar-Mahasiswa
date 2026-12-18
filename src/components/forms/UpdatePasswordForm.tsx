'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';

interface ApiErrorPayload {
  error?: {
    message?: string;
    fields?: Record<string, string[]>;
  };
}

export function UpdatePasswordForm() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch('/api/account/password', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          current_password: currentPassword,
          password,
          password_confirmation: passwordConfirmation,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { data?: { redirectTo?: string } }
        | ApiErrorPayload
        | null;

      if (!response.ok) {
        const err = (payload as ApiErrorPayload | null)?.error;
        setErrorMessage(err?.message ?? 'Gagal memperbarui password.');
        setFieldErrors(err?.fields ?? {});
        setSubmitting(false);
        return;
      }

      setSuccessMessage('Password berhasil diperbarui.');
      setCurrentPassword('');
      setPassword('');
      setPasswordConfirmation('');
      setSubmitting(false);

      const redirectTo =
        (payload as { data?: { redirectTo?: string } } | null)?.data?.redirectTo ??
        '/account';
      router.push(redirectTo);
      router.refresh();
    } catch {
      setErrorMessage('Tidak dapat terhubung ke server.');
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {errorMessage ? (
        <div className="alert alert-danger py-2 small" role="alert">
          {errorMessage}
        </div>
      ) : null}
      {successMessage ? (
        <div className="alert alert-success py-2 small" role="status">
          {successMessage}
        </div>
      ) : null}

      <div className="mb-3">
        <label htmlFor="upd-current-password" className="form-label fw-semibold">
          Password Saat Ini
        </label>
        <input
          id="upd-current-password"
          name="current_password"
          type="password"
          className={`form-control${fieldErrors.current_password ? ' is-invalid' : ''}`}
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          autoComplete="current-password"
          required
          aria-invalid={Boolean(fieldErrors.current_password)}
          disabled={submitting}
        />
        {fieldErrors.current_password ? (
          <div className="invalid-feedback">{fieldErrors.current_password[0]}</div>
        ) : null}
      </div>

      <div className="mb-3">
        <label htmlFor="upd-password" className="form-label fw-semibold">
          Password Baru
        </label>
        <input
          id="upd-password"
          name="password"
          type="password"
          className={`form-control${fieldErrors.password ? ' is-invalid' : ''}`}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
          aria-invalid={Boolean(fieldErrors.password)}
          disabled={submitting}
        />
        {fieldErrors.password ? (
          <div className="invalid-feedback">{fieldErrors.password[0]}</div>
        ) : null}
      </div>

      <div className="mb-3">
        <label htmlFor="upd-password-confirm" className="form-label fw-semibold">
          Konfirmasi Password Baru
        </label>
        <input
          id="upd-password-confirm"
          name="password_confirmation"
          type="password"
          className={`form-control${fieldErrors.password_confirmation ? ' is-invalid' : ''}`}
          value={passwordConfirmation}
          onChange={(e) => setPasswordConfirmation(e.target.value)}
          autoComplete="new-password"
          required
          aria-invalid={Boolean(fieldErrors.password_confirmation)}
          disabled={submitting}
        />
        {fieldErrors.password_confirmation ? (
          <div className="invalid-feedback">{fieldErrors.password_confirmation[0]}</div>
        ) : null}
      </div>

      <button
        type="submit"
        className="btn btn-primary"
        disabled={submitting}
        aria-busy={submitting}
      >
        {submitting ? 'Menyimpan...' : 'Simpan Password Baru'}
      </button>
    </form>
  );
}

