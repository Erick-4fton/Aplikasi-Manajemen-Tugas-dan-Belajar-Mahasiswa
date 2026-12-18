'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ActiveLecturerOption } from '@/components/admin/AdminCoursesManager';
import { StatusBadge } from '@/components/data-display/StatusBadge';

export interface AdminCourseEditData {
  id_mata_kuliah: string;
  kode_mata_kuliah: string;
  nama_mata_kuliah: string;
  guru_dosen_id: string;
  is_archived: boolean;
  row_version: number;
}

export function AdminCourseEditForm({
  initialCourse,
  activeLecturers,
}: {
  initialCourse: AdminCourseEditData;
  activeLecturers: ActiveLecturerOption[];
}) {
  const router = useRouter();
  const [course, setCourse] = useState(initialCourse);
  const [kode, setKode] = useState(initialCourse.kode_mata_kuliah);
  const [nama, setNama] = useState(initialCourse.nama_mata_kuliah);
  const [lecturerId, setLecturerId] = useState(initialCourse.guru_dosen_id);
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
      const res = await fetch(`/api/admin/courses/${course.id_mata_kuliah}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kode_mata_kuliah: kode,
          nama_mata_kuliah: nama,
          guru_dosen_id: lecturerId,
          row_version: course.row_version,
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

      setCourse((prev) => ({
        ...prev,
        kode_mata_kuliah: json.data.kode_mata_kuliah,
        nama_mata_kuliah: json.data.nama_mata_kuliah,
        guru_dosen_id: json.data.guru_dosen_id,
        row_version: json.data.row_version,
      }));
      setSuccessMsg('Data mata kuliah berhasil diperbarui.');
      router.refresh();
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-3">
      <div>
        <Link href="/admin/courses" className="btn btn-outline-secondary btn-sm">
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Kembali ke Daftar Mata Kuliah
        </Link>
      </div>

      {errorMsg ? (
        <div className="alert alert-danger d-flex justify-content-between align-items-center mb-0" role="alert">
          <span>{errorMsg}</span>
          {conflict ? (
            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={() => window.location.reload()}
            >
              Muat Ulang Data
            </button>
          ) : null}
        </div>
      ) : null}

      {successMsg ? (
        <div className="alert alert-success mb-0" role="status">
          {successMsg}
        </div>
      ) : null}

      <section className="app-card p-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="h5 fw-bold mb-0">Edit Mata Kuliah</h2>
          <div className="d-flex gap-2 align-items-center">
            <span className="small text-secondary">Versi #{course.row_version}</span>
            <StatusBadge
              label={course.is_archived ? 'Diarsipkan' : 'Aktif'}
              variant={course.is_archived ? 'warning' : 'success'}
            />
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="row g-3">
          <div className="col-md-4">
            <label htmlFor="edit-course-kode" className="form-label small fw-semibold">
              Kode Mata Kuliah
            </label>
            <input
              id="edit-course-kode"
              className="form-control font-monospace"
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              maxLength={20}
              disabled={course.is_archived}
              required
            />
          </div>
          <div className="col-md-8">
            <label htmlFor="edit-course-nama" className="form-label small fw-semibold">
              Nama Mata Kuliah
            </label>
            <input
              id="edit-course-nama"
              className="form-control"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              maxLength={100}
              disabled={course.is_archived}
              required
            />
          </div>
          <div className="col-md-6">
            <label htmlFor="edit-course-lecturer" className="form-label small fw-semibold">
              Dosen Pengampu (Aktif)
            </label>
            <select
              id="edit-course-lecturer"
              className="form-select"
              value={lecturerId}
              onChange={(e) => setLecturerId(e.target.value)}
              disabled={course.is_archived}
              required
            >
              {activeLecturers.map((l) => (
                <option key={l.id_guru_dosen} value={l.id_guru_dosen}>
                  {l.nama_lengkap} ({l.nip_guru})
                </option>
              ))}
            </select>
          </div>
          <div className="col-12">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving || course.is_archived}
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

