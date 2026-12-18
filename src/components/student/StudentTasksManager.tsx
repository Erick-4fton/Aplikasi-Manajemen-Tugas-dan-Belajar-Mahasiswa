'use client';

import Link from 'next/link';
import { useState } from 'react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmModal } from '@/components/overlays/ConfirmModal';
import type { PaginationMeta } from '@/components/admin/AdminStudentsManager';

export interface PersonalTaskListItem {
  id_tugas: string;
  judul_tugas: string;
  deskripsi: string | null;
  deadline: string;
  is_archived: boolean;
  row_version: number;
  prioritas: { id_prioritas: string; nama_prioritas: string };
  statusTugas: { id_status: string; nama_status: string } | null;
  mataKuliah: {
    id_mata_kuliah: string;
    kode_mata_kuliah: string;
    nama_mata_kuliah: string;
  } | null;
}

export interface AcademicProgressListItem {
  id_progress: string;
  row_version: number;
  statusTugas: { id_status: string; nama_status: string };
  tugas: {
    id_tugas: string;
    judul_tugas: string;
    deadline: string;
    is_closed: boolean;
    prioritas: { id_prioritas: string; nama_prioritas: string };
    mataKuliah: {
      id_mata_kuliah: string;
      kode_mata_kuliah: string;
      nama_mata_kuliah: string;
    } | null;
  };
}

export interface SelectOptionItem {
  id: string;
  label: string;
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

function statusVariant(namaStatus: string | undefined) {
  if (namaStatus === 'Selesai') return 'success';
  if (namaStatus === 'Sedang Dikerjakan') return 'primary';
  return 'warning';
}

export function StudentTasksManager({
  initialPersonalTasks,
  initialAcademicTasks,
  initialMeta,
  priorities,
  statuses,
}: {
  initialPersonalTasks: PersonalTaskListItem[];
  initialAcademicTasks: AcademicProgressListItem[];
  initialMeta: PaginationMeta;
  priorities: SelectOptionItem[];
  statuses: SelectOptionItem[];
}) {
  const [personalTasks, setPersonalTasks] = useState(initialPersonalTasks);
  const [academicTasks, setAcademicTasks] = useState(initialAcademicTasks);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState('');
  const [idStatus, setIdStatus] = useState('');
  const [idPrioritas, setIdPrioritas] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<PersonalTaskListItem | null>(null);
  const [busyArchive, setBusyArchive] = useState(false);

  async function fetchTasks(
    nextPage = 1,
    nextSearch = search,
    nextStatus = idStatus,
    nextPrioritas = idPrioritas
  ) {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: String(meta.limit),
      });
      if (nextSearch.trim()) params.set('search', nextSearch.trim());
      if (nextStatus) params.set('id_status', nextStatus);
      if (nextPrioritas) params.set('id_prioritas', nextPrioritas);

      const res = await fetch(`/api/mahasiswa/tasks?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal memuat daftar tugas.');
        return;
      }
      setPersonalTasks(json.data.personalTasks);
      setAcademicTasks(json.data.academicTasks);
      if (json.meta) setMeta(json.meta);
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan saat memuat daftar tugas.');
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
        `/api/mahasiswa/tasks/personal/${archiveTarget.id_tugas}/archive`,
        { method: 'PATCH' }
      );
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal mengarsipkan tugas personal.');
        return;
      }
      setFeedbackMsg(
        `Tugas "${archiveTarget.judul_tugas}" diarsipkan dan tersedia di Riwayat Tugas.`
      );
      setArchiveTarget(null);
      await fetchTasks(meta.page);
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setBusyArchive(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-3">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div className="d-flex flex-wrap gap-2">
          <Link href="/mahasiswa/tasks/personal/create" className="btn btn-primary btn-sm">
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            Tambah Tugas Pribadi
          </Link>
          <Link href="/mahasiswa/task-history" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-clock-history me-1" aria-hidden="true" />
            Riwayat Tugas
          </Link>
        </div>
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
          void fetchTasks(1, search, idStatus, idPrioritas);
        }}
      >
        <div className="col-md-5">
          <label htmlFor="task-search" className="form-label small fw-semibold mb-1">
            Cari Judul Tugas
          </label>
          <input
            id="task-search"
            type="search"
            className="form-control form-control-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ketik judul tugas..."
          />
        </div>
        <div className="col-md-3">
          <label htmlFor="task-status-filter" className="form-label small fw-semibold mb-1">
            Status
          </label>
          <select
            id="task-status-filter"
            className="form-select form-select-sm"
            value={idStatus}
            onChange={(e) => {
              setIdStatus(e.target.value);
              void fetchTasks(1, search, e.target.value, idPrioritas);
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
        <div className="col-md-3">
          <label htmlFor="task-priority-filter" className="form-label small fw-semibold mb-1">
            Prioritas
          </label>
          <select
            id="task-priority-filter"
            className="form-select form-select-sm"
            value={idPrioritas}
            onChange={(e) => {
              setIdPrioritas(e.target.value);
              void fetchTasks(1, search, idStatus, e.target.value);
            }}
          >
            <option value="">Semua Prioritas</option>
            {priorities.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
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
        <div className="px-3 py-2 border-bottom d-flex justify-content-between align-items-center">
          <h2 className="h6 fw-bold mb-0">Tugas Pribadi Aktif</h2>
          <StatusBadge label="Tugas Pribadi" variant="info" />
        </div>
        {personalTasks.length === 0 ? (
          <EmptyState
            icon="bi-list-task"
            title="Belum ada tugas pribadi aktif"
            description="Buat tugas pribadi baru untuk mencatat target belajar Anda."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>Judul</th>
                  <th>Mata Kuliah</th>
                  <th>Prioritas</th>
                  <th>Deadline</th>
                  <th>Status</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {personalTasks.map((task) => (
                  <tr key={task.id_tugas}>
                    <td>
                      <div className="fw-semibold">{task.judul_tugas}</div>
                      <StatusBadge label="Tugas Pribadi" variant="info" />
                    </td>
                    <td className="small">
                      {task.mataKuliah
                        ? `${task.mataKuliah.kode_mata_kuliah} — ${task.mataKuliah.nama_mata_kuliah}`
                        : 'Umum (Tanpa MK)'}
                    </td>
                    <td>
                      <StatusBadge label={task.prioritas.nama_prioritas} variant="secondary" />
                    </td>
                    <td className="small">{formatWib(task.deadline)}</td>
                    <td>
                      <StatusBadge
                        label={task.statusTugas?.nama_status ?? 'Belum Dikerjakan'}
                        variant={statusVariant(task.statusTugas?.nama_status)}
                      />
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex flex-wrap gap-1">
                        <Link
                          href={`/mahasiswa/tasks/personal/${task.id_tugas}`}
                          className="btn btn-outline-primary btn-sm"
                        >
                          Detail
                        </Link>
                        <Link
                          href={`/mahasiswa/tasks/personal/${task.id_tugas}/edit`}
                          className="btn btn-outline-secondary btn-sm"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => setArchiveTarget(task)}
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

      <section className="app-card p-0 overflow-hidden">
        <div className="px-3 py-2 border-bottom d-flex justify-content-between align-items-center">
          <h2 className="h6 fw-bold mb-0">Tugas Akademik</h2>
          <StatusBadge label="Tugas Akademik" variant="primary" />
        </div>
        {academicTasks.length === 0 ? (
          <EmptyState
            icon="bi-clipboard-check"
            title="Belum ada tugas akademik"
            description="Tugas akademik yang didistribusikan dosen akan tampil di sini."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>Judul</th>
                  <th>Mata Kuliah</th>
                  <th>Prioritas</th>
                  <th>Deadline</th>
                  <th>Progres</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {academicTasks.map((item) => (
                  <tr key={item.id_progress}>
                    <td>
                      <div className="fw-semibold">{item.tugas.judul_tugas}</div>
                      <StatusBadge label="Tugas Akademik" variant="primary" />
                    </td>
                    <td className="small">
                      {item.tugas.mataKuliah
                        ? `${item.tugas.mataKuliah.kode_mata_kuliah} — ${item.tugas.mataKuliah.nama_mata_kuliah}`
                        : '—'}
                    </td>
                    <td>
                      <StatusBadge
                        label={item.tugas.prioritas.nama_prioritas}
                        variant="secondary"
                      />
                    </td>
                    <td className="small">{formatWib(item.tugas.deadline)}</td>
                    <td>
                      <StatusBadge
                        label={item.statusTugas.nama_status}
                        variant={statusVariant(item.statusTugas.nama_status)}
                      />
                    </td>
                    <td className="text-end">
                      <Link
                        href={`/mahasiswa/academic-tasks/${item.tugas.id_tugas}`}
                        className="btn btn-outline-primary btn-sm"
                      >
                        Detail & Progres
                      </Link>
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
        title="Arsipkan Tugas Pribadi?"
        message={`Tugas "${archiveTarget?.judul_tugas}" akan dipindahkan ke arsip dan tetap dapat dilihat di Riwayat Tugas.`}
        confirmVariant="danger"
        confirmLabel="Ya, Arsipkan"
        busy={busyArchive}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => void executeArchive()}
      />
    </div>
  );
}

