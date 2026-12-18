import Link from 'next/link';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageSession } from '@/lib/page-auth';
import { formatJakartaDateTime } from '@/lib/timezone';
import { listPersonalTaskHistory } from '@/modules/personal-tasks/service';

export const dynamic = 'force-dynamic';

export default async function PersonalTaskHistoryPage() {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const result = await listPersonalTaskHistory(session.user, { page: 1, limit: 50 });

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Riwayat Tugas Pribadi"
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-column gap-3">
        <div>
          <Link href="/mahasiswa/tasks" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Kembali ke Daftar Tugas
          </Link>
        </div>

        <section className="app-card p-0 overflow-hidden">
          {result.items.length === 0 ? (
            <EmptyState
              icon="bi-clock-history"
              title="Belum ada riwayat tugas"
              description="Tugas pribadi yang sudah selesai atau diarsipkan akan tampil di sini."
            />
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Judul Tugas</th>
                    <th>Mata Kuliah</th>
                    <th>Deadline</th>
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
                          : 'Umum'}
                      </td>
                      <td className="small">{formatJakartaDateTime(task.deadline)}</td>
                      <td>
                        <div className="d-flex gap-1">
                          <StatusBadge
                            label={task.statusTugas?.nama_status ?? '—'}
                            variant={
                              task.statusTugas?.nama_status === 'Selesai'
                                ? 'success'
                                : 'secondary'
                            }
                          />
                          {task.is_archived ? (
                            <StatusBadge label="Diarsipkan" variant="warning" />
                          ) : null}
                        </div>
                      </td>
                      <td className="text-end">
                        <Link
                          href={`/mahasiswa/tasks/personal/${task.id_tugas.toString()}`}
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
      </div>
    </AppShell>
  );
}

