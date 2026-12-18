'use client';

import Link from 'next/link';
import { useState } from 'react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { IssuedTempPasswordBanner } from '@/components/feedback/IssuedTempPasswordBanner';
import { ConfirmModal } from '@/components/overlays/ConfirmModal';
import type { PaginationMeta } from '@/components/admin/AdminStudentsManager';

export interface LecturerListItem {
  id_guru_dosen: string;
  id_user: string;
  nip_guru: string;
  nama_lengkap: string;
  is_archived: boolean;
  activeCourseCount: number;
  user: {
    id: string;
    username: string;
    is_active: boolean;
  };
  _count: {
    mataKuliah: number;
  };
}

export function AdminLecturersManager({
  initialItems,
  initialMeta,
}: {
  initialItems: LecturerListItem[];
  initialMeta: PaginationMeta;
}) {
  const [items, setItems] = useState<LecturerListItem[]>(initialItems);
  const [meta, setMeta] = useState<PaginationMeta>(initialMeta);
  const [search, setSearch] = useState('');
  const [archived, setArchived] = useState<'all' | 'active' | 'archived'>('all');
  const [loading, setLoading] = useState(false);

  const [newNama, setNewNama] = useState('');
  const [newNip, setNewNip] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [creating, setCreating] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [issuedTemp, setIssuedTemp] = useState<{
    username: string;
    temporaryPassword: string;
    expiresAt: string;
  } | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    lecturer: LecturerListItem;
    action: 'archive' | 'restore';
  } | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  async function fetchLecturers(nextPage = 1, nextSearch = search, nextArchived = archived) {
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
      const res = await fetch(`/api/admin/lecturers?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal memuat daftar dosen.');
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

  async function handleCreateLecturer(event: React.FormEvent) {
    event.preventDefault();
    setCreating(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/admin/lecturers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama_lengkap: newNama,
          nip_guru: newNip,
          username: newUsername,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const firstFieldMsg = json?.error?.fields
          ? Object.values<string[]>(json.error.fields)[0]?.[0]
          : null;
        setErrorMsg(firstFieldMsg ?? json?.error?.message ?? 'Gagal membuat akun dosen.');
        return;
      }
      setIssuedTemp({
        username: json.data.lecturer.user.username,
        temporaryPassword: json.data.temporaryPassword,
        expiresAt: json.data.expiresAt,
      });
      setNewNama('');
      setNewNip('');
      setNewUsername('');
      setFeedbackMsg(`Akun dosen ${json.data.lecturer.nama_lengkap} berhasil dibuat.`);
      await fetchLecturers(1);
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setCreating(false);
    }
  }

  async function executeArchiveRestore() {
    if (!confirmTarget) return;
    setBusyAction(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const { lecturer, action } = confirmTarget;
      const res = await fetch(`/api/admin/lecturers/${lecturer.id_guru_dosen}/${action}`, {
        method: 'PATCH',
      });
      const json = await res.json();
      if (!res.ok) {
        setConfirmTarget(null);
        setErrorMsg(json?.error?.message ?? 'Gagal memproses arsip dosen.');
        return;
      }
      setConfirmTarget(null);
      setFeedbackMsg(
        action === 'archive'
          ? `Akun ${lecturer.nama_lengkap} diarsipkan.`
          : `Akun ${lecturer.nama_lengkap} dipulihkan.`
      );
      await fetchLecturers(meta.page);
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setBusyAction(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-3">
      {issuedTemp ? (
        <IssuedTempPasswordBanner
          username={issuedTemp.username}
          temporaryPassword={issuedTemp.temporaryPassword}
          expiresAt={issuedTemp.expiresAt}
          onDismiss={() => setIssuedTemp(null)}
        />
      ) : null}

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
        <h2 className="h6 fw-bold mb-3">Tambah Akun Guru / Dosen</h2>
        <form onSubmit={(e) => void handleCreateLecturer(e)} className="row g-2 align-items-end">
          <div className="col-md-4">
            <label htmlFor="lecturer-nama" className="form-label small fw-semibold mb-1">
              Nama Lengkap
            </label>
            <input
              id="lecturer-nama"
              className="form-control form-control-sm"
              value={newNama}
              onChange={(e) => setNewNama(e.target.value)}
              maxLength={100}
              required
            />
          </div>
          <div className="col-md-3">
            <label htmlFor="lecturer-nip" className="form-label small fw-semibold mb-1">
              NIP
            </label>
            <input
              id="lecturer-nip"
              className="form-control form-control-sm"
              value={newNip}
              onChange={(e) => setNewNip(e.target.value)}
              maxLength={30}
              required
            />
          </div>
          <div className="col-md-3">
            <label htmlFor="lecturer-username" className="form-label small fw-semibold mb-1">
              Username
            </label>
            <input
              id="lecturer-username"
              className="form-control form-control-sm"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              minLength={3}
              maxLength={50}
              required
            />
          </div>
          <div className="col-md-2">
            <button type="submit" className="btn btn-primary btn-sm w-100" disabled={creating}>
              {creating ? 'Membuat...' : 'Tambah Dosen'}
            </button>
          </div>
        </form>
      </section>

      <form
        className="app-card p-3 d-flex flex-wrap gap-2 align-items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void fetchLecturers(1, search, archived);
        }}
      >
        <div className="flex-grow-1" style={{ minWidth: '220px' }}>
          <label htmlFor="lecturer-search" className="form-label small fw-semibold mb-1">
            Cari Nama, NIP, atau Username
          </label>
          <input
            id="lecturer-search"
            type="search"
            className="form-control form-control-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="lecturer-archived" className="form-label small fw-semibold mb-1">
            Status Arsip
          </label>
          <select
            id="lecturer-archived"
            className="form-select form-select-sm"
            value={archived}
            onChange={(e) => {
              const nextVal = e.target.value as 'all' | 'active' | 'archived';
              setArchived(nextVal);
              void fetchLecturers(1, search, nextVal);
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
            icon="bi-person-badge"
            title="Belum ada data guru/dosen"
            description="Tambahkan akun guru/dosen baru atau ubah filter pencarian."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>NIP</th>
                  <th>Nama Lengkap</th>
                  <th>Username</th>
                  <th>MK Aktif</th>
                  <th>Status</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((lecturer) => (
                  <tr key={lecturer.id_guru_dosen}>
                    <td className="font-monospace small">{lecturer.nip_guru}</td>
                    <td className="fw-semibold">{lecturer.nama_lengkap}</td>
                    <td className="text-secondary small">@{lecturer.user.username}</td>
                    <td>{lecturer.activeCourseCount}</td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        <StatusBadge
                          label={lecturer.user.is_active ? 'Aktif' : 'Nonaktif'}
                          variant={lecturer.user.is_active ? 'success' : 'secondary'}
                        />
                        {lecturer.is_archived ? (
                          <StatusBadge label="Diarsipkan" variant="warning" />
                        ) : null}
                      </div>
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-1">
                        <Link
                          href={`/admin/lecturers/${lecturer.id_guru_dosen}`}
                          className="btn btn-outline-primary btn-sm"
                        >
                          Detail
                        </Link>
                        {!lecturer.is_archived ? (
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            onClick={() => setConfirmTarget({ lecturer, action: 'archive' })}
                          >
                            Arsipkan
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-outline-success btn-sm"
                            onClick={() => setConfirmTarget({ lecturer, action: 'restore' })}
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

      <ConfirmModal
        open={confirmTarget !== null}
        title={
          confirmTarget?.action === 'archive'
            ? 'Arsipkan Akun Guru/Dosen?'
            : 'Pulihkan Akun Guru/Dosen?'
        }
        message={
          confirmTarget?.action === 'archive'
            ? `Akun ${confirmTarget.lecturer.nama_lengkap} tidak dapat diarsipkan bila masih mengampu mata kuliah aktif.`
            : `Pulihkan akun ${confirmTarget?.lecturer.nama_lengkap} dan aktifkan kembali login?`
        }
        confirmVariant={confirmTarget?.action === 'archive' ? 'danger' : 'primary'}
        confirmLabel="Ya, Lanjutkan"
        busy={busyAction}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => void executeArchiveRestore()}
      />
    </div>
  );
}

