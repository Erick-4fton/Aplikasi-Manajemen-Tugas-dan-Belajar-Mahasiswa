import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppShell } from '@/components/layout/AppShell';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId } from '@/lib/serializer';
import { formatJakartaDateTime } from '@/lib/timezone';
import { getCourseProgressOverviewForLecturer } from '@/modules/academic-tasks/service';
import { AuthGuardError } from '@/modules/auth/guard';

export const dynamic = 'force-dynamic';

export default async function LecturerCourseProgressPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, initialTheme } = await requirePageSession(['guru_dosen']);
  const { id } = await params;
  const courseId = parseBigIntId(id);
  if (!courseId) {
    notFound();
  }

  let overview;
  try {
    overview = await getCourseProgressOverviewForLecturer(session.user, courseId);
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
      pageTitle={`Rekap Progres — ${overview.course.kode_mata_kuliah}`}
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-column gap-3">
        <div>
          <Link
            href={`/guru-dosen/courses/${overview.course.id_mata_kuliah.toString()}`}
            className="btn btn-outline-secondary btn-sm"
          >
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Kembali ke Mata Kuliah
          </Link>
        </div>

        <section className="app-card p-0 overflow-hidden">
          {overview.tasks.length === 0 ? (
            <EmptyState
              icon="bi-clipboard-check"
              title="Belum ada tugas akademik"
              description="Belum ada tugas akademik pada mata kuliah ini."
            />
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Judul Tugas</th>
                    <th>Deadline</th>
                    <th>Belum</th>
                    <th>Dikerjakan</th>
                    <th>Selesai</th>
                    <th>Status</th>
                    <th className="text-end">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.tasks.map((task) => (
                    <tr key={task.id_tugas.toString()}>
                      <td className="fw-semibold">{task.judul_tugas}</td>
                      <td className="small">{formatJakartaDateTime(task.deadline)}</td>
                      <td>{task.stats.notStarted}</td>
                      <td>{task.stats.inProgress}</td>
                      <td className="fw-semibold">{task.stats.completed}</td>
                      <td>
                        <StatusBadge
                          label={task.is_closed ? 'Ditutup' : 'Terbuka'}
                          variant={task.is_closed ? 'secondary' : 'success'}
                        />
                      </td>
                      <td className="text-end">
                        <Link
                          href={`/guru-dosen/academic-tasks/${task.id_tugas.toString()}/progress`}
                          className="btn btn-outline-primary btn-sm"
                        >
                          Detail Progres
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

