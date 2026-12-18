import Link from 'next/link';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageSession } from '@/lib/page-auth';
import { listCoursesForStudent } from '@/modules/courses/service';

export const dynamic = 'force-dynamic';

export default async function StudentCoursesPage() {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const result = await listCoursesForStudent(session.user, { page: 1, limit: 50 });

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
            title="Belum terdaftar pada mata kuliah"
            description="Anda belum memiliki enrollment aktif berstatus Terdaftar."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama Mata Kuliah</th>
                  <th>Dosen Pengampu</th>
                  <th>Periode</th>
                  <th>Tugas Terbuka</th>
                  <th className="text-end">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((item) => (
                  <tr key={item.enrollmentId.toString()}>
                    <td className="font-monospace small">{item.course.kode_mata_kuliah}</td>
                    <td className="fw-semibold">{item.course.nama_mata_kuliah}</td>
                    <td className="small">{item.course.guruDosen.nama_lengkap}</td>
                    <td className="small">
                      {item.tahun_akademik} ({item.semester})
                    </td>
                    <td>
                      <StatusBadge
                        label={`${item.course.openAcademicTaskCount} Terbuka`}
                        variant={item.course.openAcademicTaskCount > 0 ? 'primary' : 'secondary'}
                      />
                    </td>
                    <td className="text-end">
                      <Link
                        href={`/mahasiswa/courses/${item.course.id_mata_kuliah.toString()}`}
                        className="btn btn-outline-primary btn-sm"
                      >
                        Detail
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

