'use client';

import Link from 'next/link';
import { useState } from 'react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import type { PaginationMeta } from '@/components/admin/AdminStudentsManager';
import type { SelectOptionItem } from '@/components/student/StudentTasksManager';

export interface LecturerAcademicTaskListItem {
  id_tugas: string;
  judul_tugas: string;
  deadline: string;
  is_closed: boolean;
  is_archived: boolean;
  row_version: number;
  progressCount: number;
  completedCount: number;
  mataKuliah: {
    id_mata_kuliah: string;
    kode_mata_kuliah: string;
    nama_mata_kuliah: string;
  } | null;
  prioritas: { id_prioritas: string; nama_prioritas: string };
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

export function LecturerAcademicTasksManager({
  initialItems,
  initialMeta,
  courses,
}: {
  initialItems: LecturerAcademicTaskListItem[];
  initialMeta: PaginationMeta;
  courses: SelectOptionItem[];
}) {
  const [items, setItems] = useState(initialItems);
  const [meta, setMeta] = useState(initialMeta);
  const [search, setSearch] = useState('');
  const [courseId, setCourseId] = useState('');
  const [status, setStatus] = useState<'all' | 'open' | 'closed'>('all');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function fetchTasks(
    nextPage = 1,
    nextSearch = search,
    nextCourse = courseId,
    nextStatus = status
  ) {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: String(meta.limit),
        status: nextStatus,
      });
      if (nextSearch.trim()) params.set('search', nextSearch.trim());
      if (nextCourse) params.set('id_mata_kuliah', nextCourse);

      const res = await fetch(`/api/guru-dosen/academic-tasks?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal memuat daftar tugas akademik.');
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

  return (
    <div className="d-flex flex-column gap-3">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <Link href="/guru-dosen/academic-tasks/create" className="btn btn-primary btn-sm">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Buat Tugas Akademik
        </Link>
      </div>

      {errorMsg ? (
        <div className="alert alert-danger mb-0" role="alert">
          {errorMsg}
        </div>
      ) : null}

      <form
        className="app-card p-3 row g-2 align-items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void fetchTasks(1, search, courseId, status);
        }}
      >
        <div className="col-md-5">
          <label htmlFor="lect-task-search" className="form-label small fw-semibold mb-1">
            Cari Judul Tugas
          </label>
          <input
            id="lect-task-search"
            type="search"
            className="form-control form-control-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ketik judul tugas..."
          />
        </div>
        <div className="col-md-4">
          <label htmlFor="lect-task-course" className="form-label small fw-semibold mb-1">
            Mata Kuliah
          </label>
          <select
            id="lect-task-course"
            className="form-select form-select-sm"
            value={courseId}
            onChange={(e) => {
              setCourseId(e.target.value);
              void fetchTasks(1, search, e.target.value, status);
            }}
          >
            <option value="">Semua Mata Kuliah</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-2">
          <label htmlFor="lect-task-status" className="form-label small fw-semibold mb-1">
            Status
          </label>
          <select
            id="lect-task-status"
            className="form-select form-select-sm"
            value={status}
            onChange={(e) => {
              const val = e.target.value as 'all' | 'open' | 'closed';
              setStatus(val);
              void fetchTasks(1, search, courseId, val);
            }}
          >
            <option value="all">Semua</option>
            <option value="open">Terbuka</option>
            <option value="closed">Ditutup</option>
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
            icon="bi-clipboard-check"
            title="Belum ada tugas akademik"
            description="Buat tugas akademik untuk mendistribusikannya ke mahasiswa terdaftar."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>Judul Tugas</th>
                  <th>Mata Kuliah</th>
                  <th>Prioritas</th>
                  <th>Deadline</th>
                  <th>Progres</th>
                  <th>Status</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((task) => (
                  <tr key={task.id_tugas}>
                    <td className="fw-semibold">{task.judul_tugas}</td>
                    <td className="small">
                      {task.mataKuliah
                        ? `${task.mataKuliah.kode_mata_kuliah} — ${task.mataKuliah.nama_mata_kuliah}`
                        : '—'}
                    </td>
                    <td>
                      <StatusBadge label={task.prioritas.nama_prioritas} variant="info" />
                    </td>
                    <td className="small">{formatWib(task.deadline)}</td>
                    <td className="small">
                      {task.completedCount} / {task.progressCount} Selesai
                    </td>
                    <td>
                      <div className="d-flex gap-1">
                        <StatusBadge
                          label={task.is_closed ? 'Ditutup' : 'Terbuka'}
                          variant={task.is_closed ? 'secondary' : 'success'}
                        />
                        {task.is_archived ? (
                          <StatusBadge label="Diarsipkan" variant="warning" />
                        ) : null}
                      </div>
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-1">
                        <Link
                          href={`/guru-dosen/academic-tasks/${task.id_tugas}`}
                          className="btn btn-outline-primary btn-sm"
                        >
                          Detail
                        </Link>
                        <Link
                          href={`/guru-dosen/academic-tasks/${task.id_tugas}/progress`}
                          className="btn btn-outline-secondary btn-sm"
                        >
                          Progres
                        </Link>
                      </div>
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

