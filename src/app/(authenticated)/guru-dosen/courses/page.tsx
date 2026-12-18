import Link from 'next/link';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageSession } from '@/lib/page-auth';
import { listCoursesForLecturer } from '@/modules/courses/service';

export const dynamic = 'force-dynamic';

export default async function LecturerCoursesPage() {
  const { session, initialTheme } = await requirePageSession(['guru_dosen']);
  const result = await listCoursesForLecturer(session.user, { page: 1, limit: 50 });

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Mata Kuliah Saya"
      initialTheme={initialTheme}
    >
      <section className="app-card p-0 overflow-hidden">
        {result.items.length === 0 ? (
          <EmptyState
            icon="bi-journals"
            title="Belum ada mata kuliah yang diampu"
            description="Admin belum menugaskan mata kuliah kepada akun Anda."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama Mata Kuliah</th>
                  <th>Mahasiswa Terdaftar</th>
                  <th>Tugas Akademik</th>
                  <th>Status</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((course) => (
                  <tr key={course.id_mata_kuliah.toString()}>
                    <td className="font-monospace small">{course.kode_mata_kuliah}</td>
                    <td className="fw-semibold">{course.nama_mata_kuliah}</td>
                    <td>{course.activeEnrollmentCount}</td>
                    <td>{course.academicTaskCount}</td>
                    <td>
                      <StatusBadge
                        label={course.is_archived ? 'Diarsipkan' : 'Aktif'}
                        variant={course.is_archived ? 'warning' : 'success'}
                      />
                    </td>
                    <td className="text-end">
                      <Link
                        href={`/guru-dosen/courses/${course.id_mata_kuliah.toString()}`}
                        className="btn btn-outline-primary btn-sm"
                      >
                        Kelola
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AppShell>
  );
}

