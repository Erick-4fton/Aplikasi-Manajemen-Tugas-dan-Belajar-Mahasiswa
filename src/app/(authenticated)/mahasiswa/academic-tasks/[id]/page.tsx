import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { AppShell } from '@/components/layout/AppShell';
import { StudentAcademicTaskProgressClient } from '@/components/student/StudentAcademicTaskProgressClient';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId, serializeBigInt } from '@/lib/serializer';
import { formatJakartaDateTime } from '@/lib/timezone';
import { getAcademicTaskForStudent } from '@/modules/academic-tasks/service';
import { AuthGuardError } from '@/modules/auth/guard';

export const dynamic = 'force-dynamic';

export default async function StudentAcademicTaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const { id } = await params;
  const taskId = parseBigIntId(id);
  if (!taskId) {
    notFound();
  }

  let detail;
  try {
    detail = await getAcademicTaskForStudent(session.user, taskId);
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
          <Link href="/mahasiswa/tasks" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Kembali ke Daftar Tugas
          </Link>
        </div>

        <section className="app-card p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
            <div>
              <div className="mb-1">
                <StatusBadge label="Tugas Akademik (Read-Only)" variant="primary" />
              </div>
              <h2 className="h5 fw-bold mb-1">{detail.task.judul_tugas}</h2>
              <p className="text-secondary small mb-0">
                {detail.task.mataKuliah?.kode_mata_kuliah} —{' '}
                {detail.task.mataKuliah?.nama_mata_kuliah} · Deadline{' '}
                {formatJakartaDateTime(detail.task.deadline)}
              </p>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <StatusBadge label={detail.task.prioritas.nama_prioritas} variant="info" />
              <StatusBadge
                label={detail.task.is_closed ? 'Ditutup' : 'Terbuka'}
                variant={detail.task.is_closed ? 'secondary' : 'success'}
              />
              {detail.task.is_archived ? (
                <StatusBadge label="Diarsipkan" variant="warning" />
              ) : null}
            </div>
          </div>

          <dl className="row small mb-0">
            <dt className="col-sm-3 text-secondary">Dosen Pengampu</dt>
            <dd className="col-sm-9">
              {detail.task.mataKuliah?.guruDosen.nama_lengkap ?? '—'}
            </dd>
            <dt className="col-sm-3 text-secondary">Instruksi</dt>
            <dd className="col-sm-9" style={{ whiteSpace: 'pre-wrap' }}>
              {detail.task.deskripsi ?? '—'}
            </dd>
          </dl>
        </section>

        <StudentAcademicTaskProgressClient
          taskId={detail.task.id_tugas.toString()}
          isClosed={detail.task.is_closed}
          isArchived={detail.task.is_archived}
          initialProgress={serializeBigInt(detail.progress)}
          statuses={detail.statuses.map((s) => ({
            id: s.id_status.toString(),
            label: s.nama_status,
          }))}
        />
      </div>
    </AppShell>
  );
}

