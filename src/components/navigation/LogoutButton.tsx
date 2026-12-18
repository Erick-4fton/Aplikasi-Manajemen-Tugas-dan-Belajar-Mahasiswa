'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function LogoutButton() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const handleLogout = async () => {
    setSubmitting(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/login');
      router.refresh();
    }
  };

  return (
    <button
      type="button"
      className="btn btn-outline-danger btn-sm d-inline-flex align-items-center gap-1"
      onClick={handleLogout}
      disabled={submitting}
      aria-busy={submitting}
    >
      <i className="bi bi-box-arrow-right" aria-hidden="true" />
      <span>{submitting ? 'Keluar...' : 'Keluar'}</span>
    </button>
  );
}

