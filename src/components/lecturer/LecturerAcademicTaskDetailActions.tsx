'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ConfirmModal } from '@/components/overlays/ConfirmModal';

export function LecturerAcademicTaskDetailActions({
  taskId,
  judulTugas,
  isClosed,
  isArchived,
}: {
  taskId: string;
  judulTugas: string;
  isClosed: boolean;
  isArchived: boolean;
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleCloseTask() {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/guru-dosen/academic-tasks/${taskId}/close`, {
        method: 'PATCH',
      });
      const json = await res.json();
      if (!res.ok) {
        setConfirmOpen(false);
        setErrorMsg(json?.error?.message ?? 'Gagal menutup tugas akademik.');
        return;
      }
      setConfirmOpen(false);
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
        <Link
          href={`/guru-dosen/academic-tasks/${taskId}/progress`}
          className="btn btn-primary btn-sm"
        >
          Kelola Progres Mahasiswa
        </Link>
        {!isArchived ? (
          <Link
            href={`/guru-dosen/academic-tasks/${taskId}/edit`}
            className="btn btn-outline-secondary btn-sm"
          >
            Edit Definisi
          </Link>
        ) : null}
        {!isClosed && !isArchived ? (
          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            onClick={() => setConfirmOpen(true)}
          >
            Tutup Tugas
          </button>
        ) : null}
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="Tutup Tugas Akademik?"
        message={`Setelah tugas "${judulTugas}" ditutup, mahasiswa tidak dapat mengubah progresnya lagi dan enrollment baru tidak menerima tugas ini. Dosen tetap dapat melakukan koreksi progres.`}
        confirmVariant="danger"
        confirmLabel="Ya, Tutup Tugas"
        busy={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleCloseTask()}
      />
    </div>
  );
}

