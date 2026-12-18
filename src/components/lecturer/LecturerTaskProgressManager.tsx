'use client';

import { useState } from 'react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import type { SelectOptionItem } from '@/components/student/StudentTasksManager';

export interface LecturerProgressRow {
  id_progress: string;
  id_status: string;
  tanggal_ubah: string;
  row_version: number;
  mahasiswa: {
    id_mahasiswa: string;
    npm: string;
    nama_lengkap: string;
    is_archived: boolean;
  };
  statusTugas: { id_status: string; nama_status: string };
  diubahOleh: { id: string; username: string; role: string };
}

export function LecturerTaskProgressManager({
  initialItems,
  statuses,
  isArchived,
}: {
  initialItems: LecturerProgressRow[];
  statuses: SelectOptionItem[];
  isArchived: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [draftStatuses, setDraftStatuses] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const row of initialItems) {
      map[row.id_progress] = row.id_status;
    }
    return map;
  });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleCorrect(row: LecturerProgressRow) {
    setBusyId(row.id_progress);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/guru-dosen/progress/${row.id_progress}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_status: draftStatuses[row.id_progress] ?? row.id_status,
          row_version: row.row_version,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal mengoreksi progres mahasiswa.');
        return;
      }

      setItems((prev) =>
        prev.map((item) =>
          item.id_progress === row.id_progress ? { ...item, ...json.data } : item
        )
      );
      setSuccessMsg(
        `Progres ${row.mahasiswa.nama_lengkap} dikoreksi menjadi ${json.data.statusTugas.nama_status}.`
      );
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="d-flex flex-column gap-3">
      {isArchived ? (
        <div className="alert alert-warning mb-0" role="status">
          Tugas akademik ini sudah diarsipkan sehingga koreksi progres dinonaktifkan.
        </div>
      ) : null}

      {errorMsg ? (
        <div className="alert alert-danger mb-0" role="alert">
          {errorMsg}
        </div>
      ) : null}
      {successMsg ? (
        <div className="alert alert-success mb-0" role="status">
          {successMsg}
        </div>
      ) : null}

      <section className="app-card p-0 overflow-hidden">
        {items.length === 0 ? (
          <EmptyState
            icon="bi-people"
            title="Belum ada progres mahasiswa"
            description="Belum ada mahasiswa terdaftar yang menerima tugas akademik ini."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>NPM</th>
                  <th>Mahasiswa</th>
                  <th>Status Saat Ini</th>
                  <th>Diubah Oleh</th>
                  <th>Koreksi Status</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id_progress}>
                    <td className="font-monospace small">{row.mahasiswa.npm}</td>
                    <td className="fw-semibold">{row.mahasiswa.nama_lengkap}</td>
                    <td>
                      <StatusBadge
                        label={row.statusTugas.nama_status}
                        variant={
                          row.statusTugas.nama_status === 'Selesai'
                            ? 'success'
                            : row.statusTugas.nama_status === 'Sedang Dikerjakan'
                              ? 'primary'
                              : 'warning'
                        }
                      />
                    </td>
                    <td className="small text-secondary">
                      @{row.diubahOleh.username} ({row.diubahOleh.role})
                    </td>
                    <td>
                      <select
                        aria-label={`Status progres ${row.mahasiswa.nama_lengkap}`}
                        className="form-select form-select-sm"
                        value={draftStatuses[row.id_progress] ?? row.id_status}
                        disabled={isArchived || busyId === row.id_progress}
                        onChange={(e) =>
                          setDraftStatuses((prev) => ({
                            ...prev,
                            [row.id_progress]: e.target.value,
                          }))
                        }
                      >
                        {statuses.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="text-end">
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        disabled={isArchived || busyId === row.id_progress}
                        onClick={() => void handleCorrect(row)}
                      >
                        {busyId === row.id_progress ? 'Menyimpan...' : 'Simpan Koreksi'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

