import Link from 'next/link';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageSession } from '@/lib/page-auth';
import { formatJakartaDateTime } from '@/lib/timezone';
import { listAcademicMonitoringTasks } from '@/modules/academic-tasks/service';

export const dynamic = 'force-dynamic';

export default async function AdminAcademicMonitoringPage() {
  const { session, initialTheme } = await requirePageSession(['admin']);
  const result = await listAcademicMonitoringTasks(session.user, {
    page: 1,
    limit: 50,
  });

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Monitoring Tugas Akademik (Read-Only)"
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-column gap-3">
        <div className="alert alert-info mb-0 small" role="status">
          Tampilan monitoring ini bersifat <strong>read-only</strong> dan hanya memuat definisi serta
          progres tugas akademik (tanpa data tugas pribadi maupun aktivitas belajar mahasiswa).
        </div>

        <section className="app-card p-0 overflow-hidden">
          {result.items.length === 0 ? (
            <EmptyState
              icon="bi-graph-up"
              title="Belum ada tugas akademik"
              description="Belum ada tugas akademik yang dibuat oleh dosen."
            />
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Tugas Akademik</th>
                    <th>Mata Kuliah</th>
                    <th>Dosen</th>
                    <th>Deadline</th>
                    <th>Progres</th>
                    <th>Status</th>
                    <th className="text-end">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((task) => (
                    <tr key={task.id_tugas.toString()}>
                      <td className="fw-semibold">{task.judul_tugas}</td>
                      <td className="small">
                        {task.mataKuliah
                          ? `${task.mataKuliah.kode_mata_kuliah} — ${task.mataKuliah.nama_mata_kuliah}`
                          : '—'}
                      </td>
                      <td className="small">
                        {task.mataKuliah?.guruDosen.nama_lengkap ?? '—'}
                      </td>
                      <td className="small">{formatJakartaDateTime(task.deadline)}</td>
                      <td className="small">
                        {task.completedCount} / {task.progressCount} Selesai
                      </td>
                      <td>
                        <StatusBadge
                          label={task.is_closed ? 'Ditutup' : 'Terbuka'}
                          variant={task.is_closed ? 'secondary' : 'success'}
                        />
                      </td>
                      <td className="text-end">
                        <Link
                          href={`/admin/academic-monitoring/tasks/${task.id_tugas.toString()}`}
                          className="btn btn-outline-primary btn-sm"
                        >
                          Lihat Detail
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

