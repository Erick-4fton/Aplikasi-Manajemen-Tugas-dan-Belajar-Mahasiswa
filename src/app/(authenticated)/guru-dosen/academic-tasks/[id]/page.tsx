import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { AppShell } from '@/components/layout/AppShell';
import { LecturerAcademicTaskDetailActions } from '@/components/lecturer/LecturerAcademicTaskDetailActions';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId } from '@/lib/serializer';
import { formatJakartaDateTime } from '@/lib/timezone';
import { getAcademicTaskForLecturer } from '@/modules/academic-tasks/service';
import { AuthGuardError } from '@/modules/auth/guard';

export const dynamic = 'force-dynamic';

export default async function LecturerAcademicTaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, initialTheme } = await requirePageSession(['guru_dosen']);
  const { id } = await params;
  const taskId = parseBigIntId(id);
  if (!taskId) {
    notFound();
  }

  let task;
  try {
    task = await getAcademicTaskForLecturer(session.user, taskId);
  } catch (error) {
    if (
      error instanceof NotFoundError ||
      (error instanceof AuthGuardError && error.status === 404)
    ) {
      notFound();
    }
    throw error;
  }

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Detail Tugas Akademik"
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-column gap-3">
        <div>
          <Link href="/guru-dosen/academic-tasks" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Kembali ke Tugas Akademik
          </Link>
        </div>

        <section className="app-card p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
            <div>
              <span className="font-monospace small text-secondary">
                {task.mataKuliah?.kode_mata_kuliah} — {task.mataKuliah?.nama_mata_kuliah}
              </span>
              <h2 className="h5 fw-bold mb-1">{task.judul_tugas}</h2>
              <p className="text-secondary small mb-0">
                Deadline: {formatJakartaDateTime(task.deadline)} · {task.completedCount} /{' '}
                {task.progressCount} mahasiswa selesai
              </p>
            </div>
            <div className="d-flex gap-2">
              <StatusBadge label={task.prioritas.nama_prioritas} variant="info" />
              <StatusBadge
                label={task.is_closed ? 'Ditutup' : 'Terbuka'}
                variant={task.is_closed ? 'secondary' : 'success'}
              />
              {task.is_archived ? (
                <StatusBadge label="Diarsipkan" variant="warning" />
              ) : null}
            </div>
          </div>

          <dl className="row small mb-4">
            <dt className="col-sm-3 text-secondary">Versi Data</dt>
            <dd className="col-sm-9">#{task.row_version}</dd>
            <dt className="col-sm-3 text-secondary">Instruksi</dt>
            <dd className="col-sm-9" style={{ whiteSpace: 'pre-wrap' }}>
              {task.deskripsi ?? '—'}
            </dd>
          </dl>

          <LecturerAcademicTaskDetailActions
            taskId={task.id_tugas.toString()}
            judulTugas={task.judul_tugas}
            isClosed={task.is_closed}
            isArchived={task.is_archived}
          />
        </section>
      </div>
    </AppShell>
  );
}

