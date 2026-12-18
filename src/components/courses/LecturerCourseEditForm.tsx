'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { StatusBadge } from '@/components/data-display/StatusBadge';

export function LecturerCourseEditForm({
  courseId,
  kodeMataKuliah,
  initialNama,
  initialRowVersion,
  isArchived,
}: {
  courseId: string;
  kodeMataKuliah: string;
  initialNama: string;
  initialRowVersion: number;
  isArchived: boolean;
}) {
  const router = useRouter();
  const [nama, setNama] = useState(initialNama);
  const [rowVersion, setRowVersion] = useState(initialRowVersion);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setConflict(false);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/guru-dosen/courses/${courseId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama_mata_kuliah: nama,
          row_version: rowVersion,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (res.status === 409) {
          setConflict(true);
        }
        setErrorMsg(json?.error?.message ?? 'Gagal memperbarui mata kuliah.');
        return;
      }
      setRowVersion(json.data.row_version);
      setNama(json.data.nama_mata_kuliah);
      setSuccessMsg('Nama mata kuliah berhasil diperbarui.');
      router.refresh();
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="app-card p-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <span className="font-monospace small text-secondary">{kodeMataKuliah}</span>
          <h2 className="h5 fw-bold mb-0">{nama}</h2>
        </div>
        <div className="d-flex gap-2 align-items-center">
          <span className="small text-secondary">Versi #{rowVersion}</span>
          <StatusBadge
            label={isArchived ? 'Diarsipkan' : 'Aktif'}
            variant={isArchived ? 'warning' : 'success'}
          />
        </div>
      </div>

      {errorMsg ? (
        <div className="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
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
        <div className="alert alert-success" role="status">
          {successMsg}
        </div>
      ) : null}

      <form onSubmit={(e) => void handleSubmit(e)} className="row g-3">
        <div className="col-md-4">
          <label htmlFor="lecturer-course-kode" className="form-label small fw-semibold">
            Kode Mata Kuliah (Read-Only)
          </label>
          <input
            id="lecturer-course-kode"
            className="form-control font-monospace"
            value={kodeMataKuliah}
            disabled
            readOnly
          />
        </div>
        <div className="col-md-8">
          <label htmlFor="lecturer-course-nama" className="form-label small fw-semibold">
            Nama Mata Kuliah
          </label>
          <input
            id="lecturer-course-nama"
            className="form-control"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            maxLength={100}
            disabled={isArchived}
            required
          />
        </div>
        <div className="col-12">
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={saving || isArchived}
          >
            {saving ? 'Menyimpan...' : 'Simpan Nama Mata Kuliah'}
          </button>
        </div>
      </form>
    </section>
  );
}

