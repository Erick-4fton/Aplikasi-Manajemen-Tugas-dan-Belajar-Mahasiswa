'use client';

import Link from 'next/link';
import { useState } from 'react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmModal } from '@/components/overlays/ConfirmModal';
import type { PaginationMeta } from '@/components/admin/AdminStudentsManager';
import type { SelectOptionItem } from '@/components/student/StudentTasksManager';

export interface StudyActivityListItem {
  id_aktivitas: string;
  judul_aktivitas: string;
  materi_belajar: string | null;
  waktu_mulai: string;
  durasi_menit: number;
  is_archived: boolean;
  row_version: number;
  statusBelajar: { id_status_belajar: string; nama_status: string };
  mataKuliah: {
    id_mata_kuliah: string;
    kode_mata_kuliah: string;
    nama_mata_kuliah: string;
  } | null;
}

function formatWib(iso: string) {
  return `${new Date(iso).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })} WIB`;
}

export function StudentStudyActivitiesManager({
  initialItems,
  initialMeta,
  statuses,
}: {
  initialItems: StudyActivityListItem[];
  initialMeta: PaginationMeta;
  statuses: SelectOptionItem[];
}) {
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState('');
  const [idStatus, setIdStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<StudyActivityListItem | null>(null);
  const [busyArchive, setBusyArchive] = useState(false);

  async function fetchActivities(
    nextPage = 1,
    nextSearch = search,
    nextStatus = idStatus
  ) {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: String(meta.limit),
      });
      if (nextSearch.trim()) params.set('search', nextSearch.trim());
      if (nextStatus) params.set('id_status_belajar', nextStatus);

      const res = await fetch(`/api/mahasiswa/study-activities?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal memuat aktivitas belajar.');
        return;
      }
      setItems(json.data);
      if (json.meta) setMeta(json.meta);
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setLoading(false);
    }
  }

  async function executeArchive() {
    if (!archiveTarget) return;
    setBusyArchive(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(
        `/api/mahasiswa/study-activities/${archiveTarget.id_aktivitas}/archive`,
        { method: 'PATCH' }
      );
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal mengarsipkan aktivitas belajar.');
        return;
      }
      setFeedbackMsg(
        `Aktivitas "${archiveTarget.judul_aktivitas}" diarsipkan ke Riwayat Belajar.`
      );
      setArchiveTarget(null);
      await fetchActivities(meta.page);
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setBusyArchive(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-3">
      <div className="d-flex flex-wrap gap-2">
        <Link href="/mahasiswa/study-activities/create" className="btn btn-primary btn-sm">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Tambah Aktivitas Belajar
        </Link>
        <Link href="/mahasiswa/study-history" className="btn btn-outline-secondary btn-sm">
          <i className="bi bi-clock-history me-1" aria-hidden="true" />
          Riwayat Belajar
        </Link>
      </div>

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
        className="app-card p-3 row g-2 align-items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void fetchActivities(1, search, idStatus);
        }}
      >
        <div className="col-md-7">
          <label htmlFor="study-search" className="form-label small fw-semibold mb-1">
            Cari Judul Aktivitas
          </label>
          <input
            id="study-search"
            type="search"
            className="form-control form-control-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ketik judul aktivitas..."
          />
        </div>
        <div className="col-md-4">
          <label htmlFor="study-status" className="form-label small fw-semibold mb-1">
            Status Belajar
          </label>
          <select
            id="study-status"
            className="form-select form-select-sm"
            value={idStatus}
            onChange={(e) => {
              setIdStatus(e.target.value);
              void fetchActivities(1, search, e.target.value);
            }}
          >
            <option value="">Semua Status</option>
            {statuses.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-1">
          <button type="submit" className="btn btn-primary btn-sm w-100" disabled={loading}>
            Filter
          </button>
        </div>
      </form>

      <section className="app-card p-0 overflow-hidden">
        {items.length === 0 ? (
          <EmptyState
            icon="bi-book"
            title="Belum ada aktivitas belajar"
            description="Catat sesi belajar Anda secara terstruktur."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>Judul Aktivitas</th>
                  <th>Mata Kuliah</th>
                  <th>Waktu Mulai</th>
                  <th>Durasi</th>
                  <th>Status</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((activity) => (
                  <tr key={activity.id_aktivitas}>
                    <td className="fw-semibold">{activity.judul_aktivitas}</td>
                    <td className="small">
                      {activity.mataKuliah
                        ? `${activity.mataKuliah.kode_mata_kuliah} — ${activity.mataKuliah.nama_mata_kuliah}`
                        : 'Umum'}
                    </td>
                    <td className="small">{formatWib(activity.waktu_mulai)}</td>
                    <td className="small">{activity.durasi_menit} menit</td>
                    <td>
                      <StatusBadge
                        label={activity.statusBelajar.nama_status}
                        variant={
                          activity.statusBelajar.nama_status === 'Selesai'
                            ? 'success'
                            : 'primary'
                        }
                      />
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex flex-wrap gap-1">
                        <Link
                          href={`/mahasiswa/study-activities/${activity.id_aktivitas}`}
                          className="btn btn-outline-primary btn-sm"
                        >
                          Detail
                        </Link>
                        <Link
                          href={`/mahasiswa/study-activities/${activity.id_aktivitas}/edit`}
                          className="btn btn-outline-secondary btn-sm"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => setArchiveTarget(activity)}
                        >
                          Arsipkan
                        </button>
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
        title="Arsipkan Aktivitas Belajar?"
        message={`Aktivitas "${archiveTarget?.judul_aktivitas}" akan dipindahkan ke arsip dan tetap tersedia di Riwayat Belajar.`}
        confirmVariant="danger"
        confirmLabel="Ya, Arsipkan"
        busy={busyArchive}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => void executeArchive()}
      />
    </div>
  );
}

