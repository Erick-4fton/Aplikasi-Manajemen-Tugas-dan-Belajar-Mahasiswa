import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppShell } from '@/components/layout/AppShell';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId } from '@/lib/serializer';
import { formatJakartaDateTime } from '@/lib/timezone';
import { AuthGuardError } from '@/modules/auth/guard';
import { getCourseForStudent } from '@/modules/courses/service';

export const dynamic = 'force-dynamic';

export default async function StudentCourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const { id } = await params;
  const courseId = parseBigIntId(id);
  if (!courseId) {
    notFound();
  }

  let detail;
  try {
    detail = await getCourseForStudent(session.user, courseId);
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
      pageTitle={`${detail.course.kode_mata_kuliah} — ${detail.course.nama_mata_kuliah}`}
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-column gap-3">
        <div>
          <Link href="/mahasiswa/courses" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Kembali ke Mata Kuliah Saya
          </Link>
        </div>

        <section className="app-card p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
            <div>
              <span className="font-monospace small text-secondary">
                {detail.course.kode_mata_kuliah}
              </span>
              <h2 className="h5 fw-bold mb-1">{detail.course.nama_mata_kuliah}</h2>
              <p className="text-secondary small mb-0">
                Dosen Pengampu: {detail.course.guruDosen.nama_lengkap} (NIP{' '}
                {detail.course.guruDosen.nip_guru})
              </p>
            </div>
            {detail.enrollment ? (
              <StatusBadge
                label={`${detail.enrollment.tahun_akademik} (${detail.enrollment.semester})`}
                variant="success"
              />
            ) : null}
          </div>
        </section>

        <section className="app-card p-4">
          <h3 className="h6 fw-bold mb-3">Tugas Akademik</h3>
          {detail.academicTasks.length === 0 ? (
            <EmptyState
              icon="bi-clipboard-check"
              title="Belum ada tugas akademik"
              description="Dosen pengampu belum menambahkan tugas akademik pada mata kuliah ini."
            />
          ) : (
            <div className="table-responsive">
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>Judul Tugas</th>
                    <th>Prioritas</th>
                    <th>Deadline</th>
                    <th>Status Progres Anda</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.academicTasks.map((task) => (
                    <tr key={task.id_tugas.toString()}>
                      <td>
                        <div className="fw-semibold">{task.judul_tugas}</div>
                        {task.is_closed ? (
                          <span className="text-secondary small">Tugas sudah ditutup</span>
                        ) : null}
                      </td>
                      <td>
                        <StatusBadge label={task.prioritas.nama_prioritas} variant="info" />
                      </td>
                      <td className="small">{formatJakartaDateTime(task.deadline)}</td>
                      <td>
                        <StatusBadge
                          label={task.myProgress?.statusTugas.nama_status ?? 'Belum Terdistribusi'}
                          variant={
                            task.myProgress?.statusTugas.nama_status === 'Selesai'
                              ? 'success'
                              : 'warning'
                          }
                        />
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

