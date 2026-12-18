'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ConfirmModal } from '@/components/overlays/ConfirmModal';

export function StudyActivityDetailActions({
  activityId,
  judulAktivitas,
  isArchived,
}: {
  activityId: string;
  judulAktivitas: string;
  isArchived: boolean;
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleArchive() {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/mahasiswa/study-activities/${activityId}/archive`,
        { method: 'PATCH' }
      );
      const json = await res.json();
      if (!res.ok) {
        setConfirmOpen(false);
        setErrorMsg(json?.error?.message ?? 'Gagal mengarsipkan aktivitas.');
        return;
      }
      router.push('/mahasiswa/study-activities');
      router.refresh();
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-2">
      {errorMsg ? (
        <div className="alert alert-danger mb-0" role="alert">
          {errorMsg}
        </div>
      ) : null}

      <div className="d-flex flex-wrap gap-2">
        {!isArchived ? (
          <>
            <Link
              href={`/mahasiswa/study-activities/${activityId}/edit`}
              className="btn btn-outline-primary btn-sm"
            >
              Edit Aktivitas
            </Link>
            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={() => setConfirmOpen(true)}
            >
              Arsipkan
            </button>
          </>
        ) : null}
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="Arsipkan Aktivitas Belajar?"
        message={`Aktivitas "${judulAktivitas}" akan diarsipkan dan tetap tersedia pada Riwayat Belajar.`}
        confirmVariant="danger"
        confirmLabel="Ya, Arsipkan"
        busy={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleArchive()}
      />
    </div>
  );
}

