'use client';

import Link from 'next/link';
import { useState } from 'react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmModal } from '@/components/overlays/ConfirmModal';

export interface StudentListItem {
  id_mahasiswa: string;
  id_user: string;
  npm: string;
  nama_lengkap: string;
  is_archived: boolean;
  tanggal_arsip: string | null;
  user: {
    id: string;
    username: string;
    is_active: boolean;
    must_change_password: boolean;
  };
  _count: {
    enrollments: number;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminStudentsManagerProps {
  initialItems: StudentListItem[];
  initialMeta: PaginationMeta;
}

export function AdminStudentsManager({
  initialItems,
  initialMeta,
}: AdminStudentsManagerProps) {
  const [items, setItems] = useState<StudentListItem[]>(initialItems);
  const [meta, setMeta] = useState<PaginationMeta>(initialMeta);
  const [search, setSearch] = useState('');
  const [archived, setArchived] = useState<'all' | 'active' | 'archived'>('all');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    student: StudentListItem;
    action: 'archive' | 'restore' | 'deactivate' | 'activate';
  } | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  async function fetchStudents(nextPage = 1, nextSearch = search, nextArchived = archived) {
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
      const res = await fetch(`/api/admin/students?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal memuat daftar mahasiswa.');
        return;
      }
      setItems(json.data);
      if (json.meta) {
        setMeta(json.meta);
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat memuat data.');
    } finally {
      setLoading(false);
    }
  }

  async function executeConfirmAction() {
    if (!confirmTarget) return;
    setBusyAction(true);
    setErrorMsg(null);
    setFeedbackMsg(null);

    const { student, action } = confirmTarget;
    try {
      let url = `/api/admin/students/${student.id_mahasiswa}/${action}`;
      let body: string | undefined;
      if (action === 'activate' || action === 'deactivate') {
        url = `/api/admin/students/${student.id_mahasiswa}/status`;
        body = JSON.stringify({ is_active: action === 'activate' });
      }

      const res = await fetch(url, {
        method: 'PATCH',
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body,
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Operasi akun gagal dijalankan.');
        return;
      }
      setConfirmTarget(null);
      setFeedbackMsg(
        action === 'archive'
          ? `Akun ${student.nama_lengkap} berhasil diarsipkan.`
          : action === 'restore'
            ? `Akun ${student.nama_lengkap} berhasil dipulihkan.`
            : action === 'activate'
              ? `Akun ${student.nama_lengkap} diaktifkan.`
              : `Akun ${student.nama_lengkap} dinonaktifkan.`
      );
      await fetchStudents(meta.page);
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat memproses aksi.');
    } finally {
      setBusyAction(false);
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

      <form
        className="app-card p-3 d-flex flex-wrap gap-2 align-items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void fetchStudents(1, search, archived);
        }}
      >
        <div className="flex-grow-1" style={{ minWidth: '220px' }}>
          <label htmlFor="student-search" className="form-label small fw-semibold mb-1">
            Cari Nama, NPM, atau Username
          </label>
          <input
            id="student-search"
            type="search"
            className="form-control form-control-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Contoh: 2301001 atau Budi..."
          />
        </div>
        <div>
          <label htmlFor="student-archived" className="form-label small fw-semibold mb-1">
            Status Arsip
          </label>
          <select
            id="student-archived"
            className="form-select form-select-sm"
            value={archived}
            onChange={(e) => {
              const nextVal = e.target.value as 'all' | 'active' | 'archived';
              setArchived(nextVal);
              void fetchStudents(1, search, nextVal);
            }}
          >
            <option value="all">Semua</option>
            <option value="active">Aktif (Non-Arsip)</option>
            <option value="archived">Diarsipkan</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
          <i className="bi bi-search me-1" aria-hidden="true" />
          Filter
        </button>
      </form>

      <section className="app-card p-0 overflow-hidden">
        {items.length === 0 ? (
          <EmptyState
            icon="bi-people"
            title="Tidak ada data mahasiswa"
            description="Coba ubah filter atau kata kunci pencarian."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>NPM</th>
                  <th>Nama Lengkap</th>
                  <th>Username</th>
                  <th>Enrollment</th>
                  <th>Status</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((student) => (
                  <tr key={student.id_mahasiswa}>
                    <td className="font-monospace small">{student.npm}</td>
                    <td className="fw-semibold">{student.nama_lengkap}</td>
                    <td className="text-secondary small">@{student.user.username}</td>
                    <td>{student._count.enrollments}</td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        <StatusBadge
                          label={student.user.is_active ? 'Login Aktif' : 'Nonaktif'}
                          variant={student.user.is_active ? 'success' : 'secondary'}
                        />
                        {student.is_archived ? (
                          <StatusBadge label="Diarsipkan" variant="warning" />
                        ) : null}
                      </div>
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex flex-wrap gap-1">
                        <Link
                          href={`/admin/students/${student.id_mahasiswa}`}
                          className="btn btn-outline-primary btn-sm"
                        >
                          Detail
                        </Link>
                        {!student.is_archived ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm"
                              onClick={() =>
                                setConfirmTarget({
                                  student,
                                  action: student.user.is_active ? 'deactivate' : 'activate',
                                })
                              }
                            >
                              {student.user.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => setConfirmTarget({ student, action: 'archive' })}
                            >
                              Arsipkan
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-outline-success btn-sm"
                            onClick={() => setConfirmTarget({ student, action: 'restore' })}
                          >
                            Pulihkan
                          </button>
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

      {meta.totalPages > 1 ? (
        <div className="d-flex justify-content-between align-items-center small text-secondary">
          <span>
            Halaman {meta.page} dari {meta.totalPages} ({meta.total} mahasiswa)
          </span>
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              disabled={meta.page <= 1 || loading}
              onClick={() => void fetchStudents(meta.page - 1)}
            >
              Sebelumnya
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              disabled={meta.page >= meta.totalPages || loading}
              onClick={() => void fetchStudents(meta.page + 1)}
            >
              Berikutnya
            </button>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={confirmTarget !== null}
        title={
          confirmTarget?.action === 'archive'
            ? 'Arsipkan Akun Mahasiswa?'
            : confirmTarget?.action === 'restore'
              ? 'Pulihkan Akun Mahasiswa?'
              : confirmTarget?.action === 'deactivate'
                ? 'Nonaktifkan Login Mahasiswa?'
                : 'Aktifkan Login Mahasiswa?'
        }
        message={
          confirmTarget?.action === 'archive'
            ? `Akun ${confirmTarget.student.nama_lengkap} akan diarsipkan, status login dinonaktifkan, dan seluruh sesi aktif dicabut.`
            : confirmTarget?.action === 'restore'
              ? `Akun ${confirmTarget.student.nama_lengkap} akan dipulihkan dan login diaktifkan kembali tanpa backfill tugas terdahulu.`
              : confirmTarget?.action === 'deactivate'
                ? `Pengguna ${confirmTarget?.student.nama_lengkap} tidak dapat login hingga diaktifkan kembali.`
                : `Izinkan ${confirmTarget?.student.nama_lengkap} untuk login kembali?`
        }
        confirmVariant={
          confirmTarget?.action === 'archive' || confirmTarget?.action === 'deactivate'
            ? 'danger'
            : 'primary'
        }
        confirmLabel="Ya, Lanjutkan"
        busy={busyAction}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => void executeConfirmAction()}
      />
    </div>
  );
}

