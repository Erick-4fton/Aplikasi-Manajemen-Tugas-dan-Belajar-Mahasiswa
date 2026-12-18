'use client';

import Link from 'next/link';
import { useState } from 'react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmModal } from '@/components/overlays/ConfirmModal';
import type { PaginationMeta } from '@/components/admin/AdminStudentsManager';

export interface ActiveLecturerOption {
  id_guru_dosen: string;
  nip_guru: string;
  nama_lengkap: string;
}

export interface AdminCourseListItem {
  id_mata_kuliah: string;
  kode_mata_kuliah: string;
  nama_mata_kuliah: string;
  guru_dosen_id: string;
  is_archived: boolean;
  row_version: number;
  guruDosen: {
    id_guru_dosen: string;
    nip_guru: string;
    nama_lengkap: string;
    is_archived: boolean;
  };
  _count: {
    enrollments: number;
    tugas: number;
  };
}

export function AdminCoursesManager({
  initialItems,
  initialMeta,
  activeLecturers,
}: {
  initialItems: AdminCourseListItem[];
  initialMeta: PaginationMeta;
  activeLecturers: ActiveLecturerOption[];
}) {
  const [items, setItems] = useState<AdminCourseListItem[]>(initialItems);
  const [meta, setMeta] = useState<PaginationMeta>(initialMeta);
  const [search, setSearch] = useState('');
  const [archived, setArchived] = useState<'all' | 'active' | 'archived'>('all');
  const [loading, setLoading] = useState(false);

  const [kode, setKode] = useState('');
  const [nama, setNama] = useState('');
  const [lecturerId, setLecturerId] = useState(activeLecturers[0]?.id_guru_dosen ?? '');
  const [creating, setCreating] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<AdminCourseListItem | null>(null);
  const [busyArchive, setBusyArchive] = useState(false);

  async function fetchCourses(nextPage = 1, nextSearch = search, nextArchived = archived) {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: String(meta.limit),
        archived: nextArchived,
      });
      if (nextSearch.trim()) {
        params.set('search', nextSearch.trim());
      }
      const res = await fetch(`/api/admin/courses?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal memuat mata kuliah.');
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

  async function handleCreateCourse(event: React.FormEvent) {
    event.preventDefault();
    setCreating(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/admin/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kode_mata_kuliah: kode,
          nama_mata_kuliah: nama,
          guru_dosen_id: lecturerId,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const firstFieldMsg = json?.error?.fields
          ? Object.values<string[]>(json.error.fields)[0]?.[0]
          : null;
        setErrorMsg(firstFieldMsg ?? json?.error?.message ?? 'Gagal menambah mata kuliah.');
        return;
      }
      setKode('');
      setNama('');
      setFeedbackMsg(`Mata kuliah ${json.data.kode_mata_kuliah} berhasil ditambahkan.`);
      await fetchCourses(1);
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setCreating(false);
    }
  }

  async function executeArchive() {
    if (!archiveTarget) return;
    setBusyArchive(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/admin/courses/${archiveTarget.id_mata_kuliah}/archive`, {
        method: 'PATCH',
      });
      const json = await res.json();
      if (!res.ok) {
        setArchiveTarget(null);
        setErrorMsg(json?.error?.message ?? 'Gagal mengarsipkan mata kuliah.');
        return;
      }
      setFeedbackMsg(`Mata kuliah ${archiveTarget.kode_mata_kuliah} diarsipkan.`);
      setArchiveTarget(null);
      await fetchCourses(meta.page);
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setBusyArchive(false);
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
        <h2 className="h6 fw-bold mb-3">Tambah Mata Kuliah</h2>
        <form onSubmit={(e) => void handleCreateCourse(e)} className="row g-2 align-items-end">
          <div className="col-md-2">
            <label htmlFor="course-kode" className="form-label small fw-semibold mb-1">
              Kode
            </label>
            <input
              id="course-kode"
              className="form-control form-control-sm"
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              maxLength={20}
              placeholder="IF204"
              required
            />
          </div>
          <div className="col-md-4">
            <label htmlFor="course-nama" className="form-label small fw-semibold mb-1">
              Nama Mata Kuliah
            </label>
            <input
              id="course-nama"
              className="form-control form-control-sm"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              maxLength={100}
              required
            />
          </div>
          <div className="col-md-4">
            <label htmlFor="course-lecturer" className="form-label small fw-semibold mb-1">
              Dosen Pengampu (Aktif)
            </label>
            <select
              id="course-lecturer"
              className="form-select form-select-sm"
              value={lecturerId}
              onChange={(e) => setLecturerId(e.target.value)}
              required
            >
              {activeLecturers.map((l) => (
                <option key={l.id_guru_dosen} value={l.id_guru_dosen}>
                  {l.nama_lengkap} ({l.nip_guru})
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-2">
            <button
              type="submit"
              className="btn btn-primary btn-sm w-100"
              disabled={creating || activeLecturers.length === 0}
            >
              {creating ? 'Menyimpan...' : 'Tambah'}
            </button>
          </div>
        </form>
      </section>

      <form
        className="app-card p-3 d-flex flex-wrap gap-2 align-items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void fetchCourses(1, search, archived);
        }}
      >
        <div className="flex-grow-1" style={{ minWidth: '220px' }}>
          <label htmlFor="course-search" className="form-label small fw-semibold mb-1">
            Cari Kode, Nama MK, atau Dosen
          </label>
          <input
            id="course-search"
            type="search"
            className="form-control form-control-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="course-archived" className="form-label small fw-semibold mb-1">
            Status Arsip
          </label>
          <select
            id="course-archived"
            className="form-select form-select-sm"
            value={archived}
            onChange={(e) => {
              const nextVal = e.target.value as 'all' | 'active' | 'archived';
              setArchived(nextVal);
              void fetchCourses(1, search, nextVal);
            }}
          >
            <option value="all">Semua</option>
            <option value="active">Aktif</option>
            <option value="archived">Diarsipkan</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
          Filter
        </button>
      </form>

      <section className="app-card p-0 overflow-hidden">
        {items.length === 0 ? (
          <EmptyState
            icon="bi-journals"
            title="Belum ada mata kuliah"
            description="Tambahkan mata kuliah baru atau ubah filter."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama Mata Kuliah</th>
                  <th>Dosen Pengampu</th>
                  <th>Enrollment</th>
                  <th>Status</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((course) => (
                  <tr key={course.id_mata_kuliah}>
                    <td className="font-monospace small">{course.kode_mata_kuliah}</td>
                    <td className="fw-semibold">{course.nama_mata_kuliah}</td>
                    <td className="small">{course.guruDosen.nama_lengkap}</td>
                    <td>{course._count.enrollments}</td>
                    <td>
                      <StatusBadge
                        label={course.is_archived ? 'Diarsipkan' : 'Aktif'}
                        variant={course.is_archived ? 'warning' : 'success'}
                      />
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-1">
                        {!course.is_archived ? (
                          <>
                            <Link
                              href={`/admin/courses/${course.id_mata_kuliah}/edit`}
                              className="btn btn-outline-primary btn-sm"
                            >
                              Edit
                            </Link>
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => setArchiveTarget(course)}
                            >
                              Arsipkan
                            </button>
                          </>
                        ) : (
                          <span className="text-secondary small">Terkunci</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmModal
        open={archiveTarget !== null}
        title="Arsipkan Mata Kuliah?"
        message={`Mata kuliah ${archiveTarget?.kode_mata_kuliah} (${archiveTarget?.nama_mata_kuliah}) akan diarsipkan dan tidak dapat menerima tugas atau enrollment baru.`}
        confirmVariant="danger"
        confirmLabel="Ya, Arsipkan"
        busy={busyArchive}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => void executeArchive()}
      />
    </div>
  );
}

