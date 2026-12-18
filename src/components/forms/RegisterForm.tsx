'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';

interface ApiErrorPayload {
  error?: {
    message?: string;
    fields?: Record<string, string[]>;
  };
}

export function RegisterForm() {
  const router = useRouter();
  const [npm, setNpm] = useState('');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          npm,
          nama_lengkap: namaLengkap,
          username,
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
        setErrorMessage(err?.message ?? 'Registrasi gagal.');
        setFieldErrors(err?.fields ?? {});
        setSubmitting(false);
        return;
      }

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

      <div className="mb-3">
        <label htmlFor="reg-npm" className="form-label fw-semibold">
          NPM
        </label>
        <input
          id="reg-npm"
          name="npm"
          type="text"
          className={`form-control${fieldErrors.npm ? ' is-invalid' : ''}`}
          value={npm}
          onChange={(e) => setNpm(e.target.value)}
          maxLength={20}
          required
          aria-invalid={Boolean(fieldErrors.npm)}
          disabled={submitting}
        />
        {fieldErrors.npm ? (
          <div className="invalid-feedback">{fieldErrors.npm[0]}</div>
        ) : null}
      </div>

      <div className="mb-3">
        <label htmlFor="reg-nama" className="form-label fw-semibold">
          Nama Lengkap
        </label>
        <input
          id="reg-nama"
          name="nama_lengkap"
          type="text"
          className={`form-control${fieldErrors.nama_lengkap ? ' is-invalid' : ''}`}
          value={namaLengkap}
          onChange={(e) => setNamaLengkap(e.target.value)}
          maxLength={100}
          required
          aria-invalid={Boolean(fieldErrors.nama_lengkap)}
          disabled={submitting}
        />
        {fieldErrors.nama_lengkap ? (
          <div className="invalid-feedback">{fieldErrors.nama_lengkap[0]}</div>
        ) : null}
      </div>

      <div className="mb-3">
        <label htmlFor="reg-username" className="form-label fw-semibold">
          Username
        </label>
        <input
          id="reg-username"
          name="username"
          type="text"
          className={`form-control${fieldErrors.username ? ' is-invalid' : ''}`}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          maxLength={50}
          required
          aria-invalid={Boolean(fieldErrors.username)}
          disabled={submitting}
        />
        {fieldErrors.username ? (
          <div className="invalid-feedback">{fieldErrors.username[0]}</div>
        ) : null}
      </div>

      <div className="mb-3">
        <label htmlFor="reg-password" className="form-label fw-semibold">
          Password
        </label>
        <input
          id="reg-password"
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
        <label htmlFor="reg-password-confirm" className="form-label fw-semibold">
          Konfirmasi Password
        </label>
        <input
          id="reg-password-confirm"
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
        className="btn btn-primary w-100 mb-3"
        disabled={submitting}
        aria-busy={submitting}
      >
        {submitting ? 'Mendaftarkan...' : 'Daftar Akun Mahasiswa'}
      </button>

      <p className="text-center small text-secondary mb-0">
        Sudah memiliki akun?{' '}
        <Link href="/login" className="fw-semibold">
          Masuk di sini
        </Link>
      </p>
    </form>
  );
}

