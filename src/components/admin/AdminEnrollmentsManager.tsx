'use client';

import { useState } from 'react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmModal } from '@/components/overlays/ConfirmModal';
import type { PaginationMeta } from '@/components/admin/AdminStudentsManager';

export interface ActiveStudentOption {
  id_mahasiswa: string;
  npm: string;
  nama_lengkap: string;
}

export interface ActiveCourseOption {
  id_mata_kuliah: string;
  kode_mata_kuliah: string;
  nama_mata_kuliah: string;
}

export interface EnrollmentListItem {
  id_mahasiswa_mata_kuliah: string;
  tahun_akademik: string;
  semester: 'Ganjil' | 'Genap';
  tanggal_daftar: string;
  status: 'Terdaftar' | 'Ditolak' | 'Dibatalkan' | 'Selesai';
  mahasiswa: {
    id_mahasiswa: string;
    npm: string;
    nama_lengkap: string;
    is_archived: boolean;
  };
  mataKuliah: {
    id_mata_kuliah: string;
    kode_mata_kuliah: string;
    nama_mata_kuliah: string;
    is_archived: boolean;
  };
}

function enrollmentBadgeVariant(status: EnrollmentListItem['status']) {
  switch (status) {
    case 'Terdaftar':
      return 'success';
    case 'Selesai':
      return 'primary';
    case 'Dibatalkan':
      return 'warning';
    case 'Ditolak':
      return 'danger';
  }
}

export function AdminEnrollmentsManager({
  initialItems,
  initialMeta,
  activeStudents,
  activeCourses,
}: {
  initialItems: EnrollmentListItem[];
  initialMeta: PaginationMeta;
  activeStudents: ActiveStudentOption[];
  activeCourses: ActiveCourseOption[];
}) {
  const [items, setItems] = useState<EnrollmentListItem[]>(initialItems);
  const [meta, setMeta] = useState<PaginationMeta>(initialMeta);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(false);

  const [studentId, setStudentId] = useState(activeStudents[0]?.id_mahasiswa ?? '');
  const [courseId, setCourseId] = useState(activeCourses[0]?.id_mata_kuliah ?? '');
  const [tahunAkademik, setTahunAkademik] = useState('2025/2026');
  const [semester, setSemester] = useState<'Ganjil' | 'Genap'>('Ganjil');
  const [submitting, setSubmitting] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    enrollment: EnrollmentListItem;
    nextStatus: 'Dibatalkan' | 'Selesai';
  } | null>(null);
  const [busyStatus, setBusyStatus] = useState(false);

  async function fetchEnrollments(
    nextPage = 1,
    nextSearch = search,
    nextStatus = statusFilter
  ) {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: String(meta.limit),
        status: nextStatus,
      });
      if (nextSearch.trim()) {
        params.set('search', nextSearch.trim());
      }
      const res = await fetch(`/api/admin/enrollments?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal memuat daftar enrollment.');
        return;
      }
      setItems(json.data);
      if (json.meta) {
        setMeta(json.meta);
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setLoading(false);
    }
  }

  async function handleEnroll(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/admin/enrollments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_mahasiswa: studentId,
          id_mata_kuliah: courseId,
          tahun_akademik: tahunAkademik,
          semester,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const firstFieldMsg = json?.error?.fields
          ? Object.values<string[]>(json.error.fields)[0]?.[0]
          : null;
        setErrorMsg(firstFieldMsg ?? json?.error?.message ?? 'Gagal mendaftarkan enrollment.');
        return;
      }

      const modeLabel = json.data.reactivated
        ? 'Enrollment direaktivasi ke Terdaftar (tanggal daftar asli dipertahankan)'
        : 'Enrollment baru berhasil dibuat';
      setFeedbackMsg(
        `${modeLabel}. Tugas akademik terbuka yang didistribusikan: ${json.data.distributedCount}.`
      );
      await fetchEnrollments(1);
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setSubmitting(false);
    }
  }

  async function executeStatusUpdate() {
    if (!confirmTarget) return;
    setBusyStatus(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const { enrollment, nextStatus } = confirmTarget;
      const res = await fetch(
        `/api/admin/enrollments/${enrollment.id_mahasiswa_mata_kuliah}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setConfirmTarget(null);
        setErrorMsg(json?.error?.message ?? 'Gagal memperbarui status enrollment.');
        return;
      }
      setConfirmTarget(null);
      setFeedbackMsg(
        `Status enrollment ${enrollment.mahasiswa.nama_lengkap} pada ${enrollment.mataKuliah.kode_mata_kuliah} diubah menjadi ${nextStatus}.`
      );
      await fetchEnrollments(meta.page);
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setBusyStatus(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-3">
      {errorMsg ? (
        <div className="alert alert-danger mb-0" role="alert">
          {errorMsg}
        </div>
      ) : null}
      {feedbackMsg ? (
        <div className="alert alert-success mb-0" role="status">
          {feedbackMsg}
        </div>
      ) : null}

      <section className="app-card p-3">
        <h2 className="h6 fw-bold mb-3">Daftarkan / Reaktivasi Enrollment Mahasiswa</h2>
        <form onSubmit={(e) => void handleEnroll(e)} className="row g-2 align-items-end">
          <div className="col-md-4">
            <label htmlFor="enr-student" className="form-label small fw-semibold mb-1">
              Mahasiswa (Aktif)
            </label>
            <select
              id="enr-student"
              className="form-select form-select-sm"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              required
            >
              {activeStudents.map((s) => (
                <option key={s.id_mahasiswa} value={s.id_mahasiswa}>
                  {s.nama_lengkap} ({s.npm})
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-3">
            <label htmlFor="enr-course" className="form-label small fw-semibold mb-1">
              Mata Kuliah (Aktif)
            </label>
            <select
              id="enr-course"
              className="form-select form-select-sm"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              required
            >
              {activeCourses.map((c) => (
                <option key={c.id_mata_kuliah} value={c.id_mata_kuliah}>
                  {c.kode_mata_kuliah} — {c.nama_mata_kuliah}
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-2">
            <label htmlFor="enr-year" className="form-label small fw-semibold mb-1">
              Tahun Akademik
            </label>
            <input
              id="enr-year"
              className="form-control form-control-sm font-monospace"
              value={tahunAkademik}
              onChange={(e) => setTahunAkademik(e.target.value)}
              pattern="\d{4}/\d{4}"
              placeholder="2025/2026"
              required
            />
          </div>
          <div className="col-md-1">
            <label htmlFor="enr-semester" className="form-label small fw-semibold mb-1">
              Semester
            </label>
            <select
              id="enr-semester"
              className="form-select form-select-sm"
              value={semester}
              onChange={(e) => setSemester(e.target.value as 'Ganjil' | 'Genap')}
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
          <div className="col-md-2">
            <button
              type="submit"
              className="btn btn-primary btn-sm w-100"
              disabled={submitting || activeStudents.length === 0 || activeCourses.length === 0}
            >
              {submitting ? 'Memproses...' : 'Simpan Enrollment'}
            </button>
          </div>
        </form>
      </section>

      <form
        className="app-card p-3 d-flex flex-wrap gap-2 align-items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void fetchEnrollments(1, search, statusFilter);
        }}
      >
        <div className="flex-grow-1" style={{ minWidth: '220px' }}>
          <label htmlFor="enr-search" className="form-label small fw-semibold mb-1">
            Cari Mahasiswa atau Mata Kuliah
          </label>
          <input
            id="enr-search"
            type="search"
            className="form-control form-control-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="enr-status" className="form-label small fw-semibold mb-1">
            Status
          </label>
          <select
            id="enr-status"
            className="form-select form-select-sm"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              void fetchEnrollments(1, search, e.target.value);
            }}
          >
            <option value="all">Semua</option>
            <option value="Terdaftar">Terdaftar</option>
            <option value="Selesai">Selesai</option>
            <option value="Dibatalkan">Dibatalkan</option>
            <option value="Ditolak">Ditolak</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
          Filter
        </button>
      </form>

      <section className="app-card p-0 overflow-hidden">
        {items.length === 0 ? (
          <EmptyState
            icon="bi-card-checklist"
            title="Belum ada data enrollment"
            description="Daftarkan mahasiswa ke mata kuliah aktif atau ubah filter."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>Mahasiswa</th>
                  <th>Mata Kuliah</th>
                  <th>Periode</th>
                  <th>Tgl Daftar</th>
                  <th>Status</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((enr) => (
                  <tr key={enr.id_mahasiswa_mata_kuliah}>
                    <td>
                      <div className="fw-semibold">{enr.mahasiswa.nama_lengkap}</div>
                      <div className="text-secondary small font-monospace">{enr.mahasiswa.npm}</div>
                    </td>
                    <td>
                      <div className="font-monospace small">{enr.mataKuliah.kode_mata_kuliah}</div>
                      <div className="small">{enr.mataKuliah.nama_mata_kuliah}</div>
                    </td>
                    <td className="small">
                      {enr.tahun_akademik} ({enr.semester})
                    </td>
                    <td className="small font-monospace">
                      {enr.tanggal_daftar.slice(0, 10)}
                    </td>
                    <td>
                      <StatusBadge
                        label={enr.status}
                        variant={enrollmentBadgeVariant(enr.status)}
                      />
                    </td>
                    <td className="text-end">
                      {enr.status === 'Terdaftar' ? (
                        <div className="d-inline-flex gap-1">
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={() =>
                              setConfirmTarget({ enrollment: enr, nextStatus: 'Selesai' })
                            }
                          >
                            Selesaikan
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            onClick={() =>
                              setConfirmTarget({ enrollment: enr, nextStatus: 'Dibatalkan' })
                            }
                          >
                            Batalkan
                          </button>
                        </div>
                      ) : (
                        <span className="text-secondary small">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmModal
        open={confirmTarget !== null}
        title={
          confirmTarget?.nextStatus === 'Dibatalkan'
            ? 'Batalkan Enrollment?'
            : 'Tandai Enrollment Selesai?'
        }
        message={`Status enrollment ${confirmTarget?.enrollment.mahasiswa.nama_lengkap} pada ${confirmTarget?.enrollment.mataKuliah.kode_mata_kuliah} akan diubah menjadi ${confirmTarget?.nextStatus}. Progres tugas historis tetap dipertahankan.`}
        confirmVariant={confirmTarget?.nextStatus === 'Dibatalkan' ? 'danger' : 'primary'}
        confirmLabel="Ya, Ubah Status"
        busy={busyStatus}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => void executeStatusUpdate()}
      />
    </div>
  );
}

