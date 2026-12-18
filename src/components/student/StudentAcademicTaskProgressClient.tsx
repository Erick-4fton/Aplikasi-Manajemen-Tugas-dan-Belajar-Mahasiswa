'use client';

import { useState } from 'react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import type { SelectOptionItem } from '@/components/student/StudentTasksManager';

export interface StudentAcademicProgressData {
  id_progress: string;
  id_status: string;
  tanggal_ubah: string;
  row_version: number;
  statusTugas: { id_status: string; nama_status: string };
  diubahOleh: { id: string; username: string; role: string };
}

export function StudentAcademicTaskProgressClient({
  taskId,
  isClosed,
  isArchived,
  initialProgress,
  statuses,
}: {
  taskId: string;
  isClosed: boolean;
  isArchived: boolean;
  initialProgress: StudentAcademicProgressData;
  statuses: SelectOptionItem[];
}) {
  const [progress, setProgress] = useState(initialProgress);
  const [selectedStatus, setSelectedStatus] = useState(initialProgress.id_status);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isLocked = isClosed || isArchived;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setConflict(false);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/mahasiswa/academic-tasks/${taskId}/progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_status: selectedStatus,
          row_version: progress.row_version,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (res.status === 409) {
          setConflict(true);
        }
        setErrorMsg(json?.error?.message ?? 'Gagal memperbarui progres.');
        return;
      }

      setProgress(json.data);
      setSelectedStatus(json.data.id_status);
      setSuccessMsg('Progres tugas akademik berhasil diperbarui.');
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="app-card p-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h3 className="h6 fw-bold mb-1">Progres Pengerjaan Anda</h3>
          <p className="text-secondary small mb-0">
            Terakhir diperbarui oleh @{progress.diubahOleh.username} ({progress.diubahOleh.role})
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <span className="small text-secondary">Versi #{progress.row_version}</span>
          <StatusBadge
            label={progress.statusTugas.nama_status}
            variant={
              progress.statusTugas.nama_status === 'Selesai'
                ? 'success'
                : progress.statusTugas.nama_status === 'Sedang Dikerjakan'
                  ? 'primary'
                  : 'warning'
            }
          />
        </div>
      </div>

      {isLocked ? (
        <div className="alert alert-warning mb-3" role="status">
          {isArchived
            ? 'Tugas akademik ini telah diarsipkan sehingga progres terkunci permanen.'
            : 'Tugas akademik ini sudah ditutup oleh dosen. Progres mahasiswa tidak dapat diubah lagi.'}
        </div>
      ) : null}

      {errorMsg ? (
        <div
          className="alert alert-danger d-flex justify-content-between align-items-center mb-3"
          role="alert"
        >
          <span>{errorMsg}</span>
          {conflict ? (
            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={() => window.location.reload()}
            >
              Muat Ulang
            </button>
          ) : null}
        </div>
      ) : null}

      {successMsg ? (
        <div className="alert alert-success mb-3" role="status">
          {successMsg}
        </div>
      ) : null}

      <form onSubmit={(e) => void handleSubmit(e)} className="row g-2 align-items-end">
        <div className="col-md-6">
          <label htmlFor="acad-progress-status" className="form-label small fw-semibold mb-1">
            Status Progres
          </label>
          <select
            id="acad-progress-status"
            className="form-select"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            disabled={isLocked || saving}
          >
            {statuses.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isLocked || saving}
          >
            {saving ? 'Menyimpan...' : 'Simpan Progres'}
          </button>
        </div>
      </form>
    </section>
  );
}

