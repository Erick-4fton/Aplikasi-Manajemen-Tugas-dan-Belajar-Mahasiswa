import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LecturerCourseEditForm } from '@/components/courses/LecturerCourseEditForm';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppShell } from '@/components/layout/AppShell';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId } from '@/lib/serializer';
import { formatJakartaDateTime } from '@/lib/timezone';
import { AuthGuardError } from '@/modules/auth/guard';
import { getCourseForLecturer } from '@/modules/courses/service';

export const dynamic = 'force-dynamic';

export default async function LecturerCourseDetailPage({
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

  let course;
  try {
    course = await getCourseForLecturer(session.user, courseId);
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
      pageTitle={`Mata Kuliah — ${course.kode_mata_kuliah}`}
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-column gap-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <Link href="/guru-dosen/courses" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Kembali ke Mata Kuliah Saya
          </Link>
          <div className="d-flex flex-wrap gap-2">
            <Link
              href={`/guru-dosen/courses/${course.id_mata_kuliah.toString()}/progress`}
              className="btn btn-outline-primary btn-sm"
            >
              Rekap Progres
            </Link>
            <Link
              href="/guru-dosen/academic-tasks/create"
              className="btn btn-primary btn-sm"
            >
              Buat Tugas Akademik
            </Link>
          </div>
        </div>

        <LecturerCourseEditForm
          courseId={course.id_mata_kuliah.toString()}
          kodeMataKuliah={course.kode_mata_kuliah}
          initialNama={course.nama_mata_kuliah}
          initialRowVersion={course.row_version}
          isArchived={course.is_archived}
        />

        <section className="app-card p-4">
          <h3 className="h6 fw-bold mb-3">
            Mahasiswa Terdaftar ({course.enrollments.length})
          </h3>
          {course.enrollments.length === 0 ? (
            <EmptyState
              icon="bi-people"
              title="Belum ada mahasiswa terdaftar"
              description="Belum ada mahasiswa berstatus Terdaftar pada mata kuliah ini."
            />
          ) : (
            <div className="table-responsive">
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>NPM</th>
                    <th>Nama Mahasiswa</th>
                    <th>Periode</th>
                  </tr>
                </thead>
                <tbody>
                  {course.enrollments.map((enr) => (
                    <tr key={enr.id_mahasiswa_mata_kuliah.toString()}>
                      <td className="font-monospace small">{enr.mahasiswa.npm}</td>
                      <td>{enr.mahasiswa.nama_lengkap}</td>
                      <td className="small">
                        {enr.tahun_akademik} ({enr.semester})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="app-card p-4">
          <h3 className="h6 fw-bold mb-3">
            Daftar Tugas Akademik ({course.tugas.length})
          </h3>
          {course.tugas.length === 0 ? (
            <EmptyState
              icon="bi-clipboard-check"
              title="Belum ada tugas akademik"
              description="Tugas akademik untuk mata kuliah ini akan tampil di sini."
            />
          ) : (
            <div className="table-responsive">
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>Judul Tugas</th>
                    <th>Deadline</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {course.tugas.map((task) => (
                    <tr key={task.id_tugas.toString()}>
                      <td className="fw-semibold">{task.judul_tugas}</td>
                      <td className="small">{formatJakartaDateTime(task.deadline)}</td>
                      <td>
                        <StatusBadge
                          label={task.is_closed ? 'Ditutup' : 'Terbuka'}
                          variant={task.is_closed ? 'secondary' : 'success'}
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

