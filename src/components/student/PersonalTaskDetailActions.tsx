'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ConfirmModal } from '@/components/overlays/ConfirmModal';

export function PersonalTaskDetailActions({
  taskId,
  judulTugas,
  isArchived,
}: {
  taskId: string;
  judulTugas: string;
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
      const res = await fetch(`/api/mahasiswa/tasks/personal/${taskId}/archive`, {
        method: 'PATCH',
      });
      const json = await res.json();
      if (!res.ok) {
        setConfirmOpen(false);
        setErrorMsg(json?.error?.message ?? 'Gagal mengarsipkan tugas.');
        return;
      }
      router.push('/mahasiswa/tasks');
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
              href={`/mahasiswa/tasks/personal/${taskId}/edit`}
              className="btn btn-outline-primary btn-sm"
            >
              Edit Tugas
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
        title="Arsipkan Tugas Pribadi?"
        message={`Tugas "${judulTugas}" akan diarsipkan dan tetap tersimpan pada Riwayat Tugas.`}
        confirmVariant="danger"
        confirmLabel="Ya, Arsipkan"
        busy={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleArchive()}
      />
    </div>
  );
}

