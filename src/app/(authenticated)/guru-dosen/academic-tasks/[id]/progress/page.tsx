import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { AppShell } from '@/components/layout/AppShell';
import { LecturerTaskProgressManager } from '@/components/lecturer/LecturerTaskProgressManager';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId, serializeBigInt } from '@/lib/serializer';
import { formatJakartaDateTime } from '@/lib/timezone';
import { listTaskProgressForLecturer } from '@/modules/academic-tasks/service';
import { AuthGuardError } from '@/modules/auth/guard';

export const dynamic = 'force-dynamic';

export default async function LecturerTaskProgressPage({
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

  let data;
  try {
    data = await listTaskProgressForLecturer(session.user, taskId, {
      page: 1,
      limit: 50,
    });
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
      pageTitle={`Progres Tugas — ${data.task.judul_tugas}`}
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-column gap-3">
        <div>
          <Link
            href={`/guru-dosen/academic-tasks/${data.task.id_tugas.toString()}`}
            className="btn btn-outline-secondary btn-sm"
          >
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Kembali ke Detail Tugas
          </Link>
        </div>

        <section className="app-card p-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <div className="fw-bold">{data.task.judul_tugas}</div>
            <div className="small text-secondary">
              {data.task.mataKuliah?.kode_mata_kuliah} · Deadline{' '}
              {formatJakartaDateTime(data.task.deadline)}
            </div>
          </div>
          <div className="d-flex gap-2">
            <StatusBadge
              label={data.task.is_closed ? 'Ditutup' : 'Terbuka'}
              variant={data.task.is_closed ? 'secondary' : 'success'}
            />
            {data.task.is_archived ? (
              <StatusBadge label="Diarsipkan" variant="warning" />
            ) : null}
          </div>
        </section>

        <LecturerTaskProgressManager
          initialItems={serializeBigInt(data.items)}
          statuses={data.statuses.map((s) => ({
            id: s.id_status.toString(),
            label: s.nama_status,
          }))}
          isArchived={data.task.is_archived}
        />
      </div>
    </AppShell>
  );
}

