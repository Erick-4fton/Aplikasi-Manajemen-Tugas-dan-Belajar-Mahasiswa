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

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { data?: { redirectTo?: string } }
        | ApiErrorPayload
        | null;

      if (!response.ok) {
        const err = (payload as ApiErrorPayload | null)?.error;
        setErrorMessage(err?.message ?? 'Login gagal.');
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
        <label htmlFor="login-username" className="form-label fw-semibold">
          Username
        </label>
        <input
          id="login-username"
          name="username"
          type="text"
          className={`form-control${fieldErrors.username ? ' is-invalid' : ''}`}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
          aria-invalid={Boolean(fieldErrors.username)}
          disabled={submitting}
        />
        {fieldErrors.username ? (
          <div className="invalid-feedback">{fieldErrors.username[0]}</div>
        ) : null}
      </div>

      <div className="mb-3">
        <label htmlFor="login-password" className="form-label fw-semibold">
          Password
        </label>
        <input
          id="login-password"
          name="password"
          type="password"
          className={`form-control${fieldErrors.password ? ' is-invalid' : ''}`}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
          aria-invalid={Boolean(fieldErrors.password)}
          disabled={submitting}
        />
        {fieldErrors.password ? (
          <div className="invalid-feedback">{fieldErrors.password[0]}</div>
        ) : null}
      </div>

      <button
        type="submit"
        className="btn btn-primary w-100 mb-3"
        disabled={submitting}
        aria-busy={submitting}
      >
        {submitting ? 'Memproses...' : 'Masuk'}
      </button>

      <p className="text-center small text-secondary mb-0">
        Belum punya akun mahasiswa?{' '}
        <Link href="/register" className="fw-semibold">
          Daftar di sini
        </Link>
      </p>
    </form>
  );
}

