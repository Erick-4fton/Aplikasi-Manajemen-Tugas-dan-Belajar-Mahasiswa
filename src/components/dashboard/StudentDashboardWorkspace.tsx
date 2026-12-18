'use client';

import Link from 'next/link';
import { useState } from 'react';
import { StatusBadge, type StatusVariant } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import type {
  UnifiedStudentDashboardTask,
  UpcomingStudySessionItem,
} from '@/modules/dashboard/service';

type TaskFilterMode = 'all' | 'academic' | 'personal';

function formatWibShort(iso: string): string {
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

function statusBadgeVariant(statusLabel: string): StatusVariant {
  if (statusLabel === 'Selesai') return 'success';
  if (statusLabel === 'Sedang Dikerjakan') return 'warning';
  return 'secondary';
}

function priorityBadgeVariant(priorityLabel: string): StatusVariant {
  if (priorityLabel === 'Tinggi') return 'danger';
  if (priorityLabel === 'Sedang') return 'info';
  return 'secondary';
}

export function StudentDashboardWorkspace({
  tasks,
  studySessions,
}: {
  tasks: UnifiedStudentDashboardTask[];
  studySessions: UpcomingStudySessionItem[];
}) {
  const [filter, setFilter] = useState<TaskFilterMode>('all');

  const academicCount = tasks.filter((t) => t.taskType === 'academic').length;
  const personalCount = tasks.filter((t) => t.taskType === 'personal').length;

  const visibleTasks =
    filter === 'all' ? tasks : tasks.filter((t) => t.taskType === filter);

  return (
    <div className="row g-3 g-xl-4 align-items-start">
      {/* Left Column: Unified Academic + Personal Priority Feed */}
      <div className="col-12 col-xl-8">
        <section className="app-card p-3 p-md-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div>
              <h2 className="h6 fw-bold mb-0">
                Prioritas Tugas Terdekat (Akademik &amp; Pribadi)
              </h2>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-1" role="group" aria-label="Filter jenis tugas">
              <button
                type="button"
                className="app-filter-pill"
                aria-pressed={filter === 'all'}
                onClick={() => setFilter('all')}
              >
                Semua ({tasks.length})
              </button>
              <button
                type="button"
                className="app-filter-pill"
                aria-pressed={filter === 'academic'}
                onClick={() => setFilter('academic')}
              >
                Akademik ({academicCount})
              </button>
              <button
                type="button"
                className="app-filter-pill"
                aria-pressed={filter === 'personal'}
                onClick={() => setFilter('personal')}
              >
                Pribadi ({personalCount})
              </button>
            </div>
          </div>

          {visibleTasks.length === 0 ? (
            <EmptyState
              icon="bi-list-task"
              title="Belum ada tugas aktif pada kategori ini"
              description="Tambahkan tugas pribadi baru atau cek seluruh daftar tugas Anda."
              action={
                <Link href="/mahasiswa/tasks/personal/create" className="btn btn-primary btn-sm">
                  Tambah Tugas Pribadi
                </Link>
              }
            />
          ) : (
            <div className="d-flex flex-column gap-2">
              {visibleTasks.map((task) => (
                <article
                  key={task.key}
                  className="app-card-subtle p-3 d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2"
                >
                  <div className="min-w-0">
                    <div className="d-flex flex-wrap align-items-center gap-1 mb-1">
                      {task.taskType === 'academic' ? (
                        <StatusBadge label="Akademik" variant="primary" />
                      ) : (
                        <span className="badge rounded-pill app-neutral-badge">Pribadi</span>
                      )}
                      <StatusBadge
                        label={task.statusLabel}
                        variant={statusBadgeVariant(task.statusLabel)}
                      />
                      <StatusBadge
                        label={`Prioritas ${task.priorityLabel}`}
                        variant={priorityBadgeVariant(task.priorityLabel)}
                      />
                    </div>
                    <h3 className="h6 fw-semibold mb-1 text-break">{task.judulTugas}</h3>
                    <div className="small text-secondary">
                      {task.courseLabel} &bull; Tenggat:{' '}
                      <strong>{formatWibShort(task.deadlineIso)}</strong>
                    </div>
                  </div>

                  <div className="flex-shrink-0">
                    <Link href={task.actionHref} className="btn btn-outline-primary btn-sm">
                      {task.actionLabel}
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="mt-3 pt-2 border-top d-flex flex-wrap justify-content-between align-items-center gap-2">
            <span className="small text-secondary">
              Diurutkan berdasarkan tenggat waktu terdekat (WIB).
            </span>
            <Link href="/mahasiswa/tasks" className="btn btn-link btn-sm p-0">
              Lihat Semua Daftar Tugas &rarr;
            </Link>
          </div>
        </section>
      </div>

      {/* Right Column: Upcoming Study Sessions & Expert Study Planner Rail */}
      <div className="col-12 col-xl-4">
        <section className="app-card p-3 p-md-4">
          <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
            <h2 className="h6 fw-bold mb-0">Jadwal &amp; Rekomendasi Belajar</h2>
            <Link href="/mahasiswa/study-activities/create" className="small fw-semibold">
              + Jadwal
            </Link>
          </div>
          <p className="small text-secondary mb-3">
            Cek potensi bentrok libur nasional dan urutan prioritas belajar berbasis Sistem Pakar
            (R1–R6).
          </p>

          {studySessions.length === 0 ? (
            <div className="app-surface-muted p-3 mb-3">
              <div className="small fw-semibold mb-1">Belum ada sesi belajar terjadwal</div>
              <div className="small text-secondary">
                Jadwalkan sesi fokus agar pengingat otomatis H-60 menit aktif sebelum mulai.
              </div>
            </div>
          ) : (
            <div className="d-flex flex-column gap-2 mb-3">
              {studySessions.map((session) => (
                <Link
                  key={session.idAktivitas}
                  href={`/mahasiswa/study-activities/${session.idAktivitas}`}
                  className="app-surface-muted p-3 text-decoration-none d-block"
                >
                  <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                    <span className="small fw-bold" style={{ color: 'var(--primary)' }}>
                      {formatWibShort(session.waktuMulaiIso)}
                    </span>
                    {session.courseCode ? (
                      <span className="badge app-neutral-badge">{session.courseCode}</span>
                    ) : null}
                  </div>
                  <div
                    className="small fw-semibold mb-1"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {session.judulAktivitas}
                  </div>
                  <div className="small text-secondary">
                    {session.durasiMenit} menit &bull; {session.statusLabel}
                  </div>
                </Link>
              ))}
            </div>
          )}

          <div className="d-grid gap-2">
            <Link href="/mahasiswa/study-planner" className="btn btn-outline-primary btn-sm">
              <i className="bi bi-calendar-check me-1" aria-hidden="true" />
              Buka Study Planner &amp; Sistem Pakar
            </Link>
            <Link href="/mahasiswa/courses" className="btn btn-outline-secondary btn-sm">
              <i className="bi bi-journals me-1" aria-hidden="true" />
              Lihat Mata Kuliah Terdaftar
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
