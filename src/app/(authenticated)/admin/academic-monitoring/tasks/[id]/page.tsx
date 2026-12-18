import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppShell } from '@/components/layout/AppShell';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId } from '@/lib/serializer';
import { formatJakartaDateTime } from '@/lib/timezone';
import { getAcademicMonitoringTaskDetail } from '@/modules/academic-tasks/service';
import { AuthGuardError } from '@/modules/auth/guard';

export const dynamic = 'force-dynamic';

export default async function AdminAcademicMonitoringDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, initialTheme } = await requirePageSession(['admin']);
  const { id } = await params;
  const taskId = parseBigIntId(id);
  if (!taskId) {
    notFound();
  }

  let detail;
  try {
    detail = await getAcademicMonitoringTaskDetail(session.user, taskId, {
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
      pageTitle={`Monitoring — ${detail.task.judul_tugas}`}
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-column gap-3">
        <div>
          <Link href="/admin/academic-monitoring" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Kembali ke Monitoring Akademik
          </Link>
        </div>

        <section className="app-card p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
            <div>
              <span className="font-monospace small text-secondary">
                {detail.task.mataKuliah?.kode_mata_kuliah} —{' '}
                {detail.task.mataKuliah?.nama_mata_kuliah}
              </span>
              <h2 className="h5 fw-bold mb-1">{detail.task.judul_tugas}</h2>
              <p className="text-secondary small mb-0">
                Dosen: {detail.task.mataKuliah?.guruDosen.nama_lengkap ?? '—'} · Deadline:{' '}
                {formatJakartaDateTime(detail.task.deadline)}
              </p>
            </div>
            <div className="d-flex gap-2">
              <StatusBadge label="Read-Only" variant="secondary" />
              <StatusBadge
                label={detail.task.is_closed ? 'Ditutup' : 'Terbuka'}
                variant={detail.task.is_closed ? 'secondary' : 'success'}
              />
            </div>
          </div>
          <p className="small text-secondary mb-0" style={{ whiteSpace: 'pre-wrap' }}>
            {detail.task.deskripsi ?? 'Tidak ada deskripsi tambahan.'}
          </p>
        </section>

        <section className="app-card p-0 overflow-hidden">
          <div className="px-3 py-2 border-bottom">
            <h3 className="h6 fw-bold mb-0">Progres Mahasiswa ({detail.progress.length})</h3>
          </div>
          {detail.progress.length === 0 ? (
            <EmptyState
              icon="bi-people"
              title="Belum ada progres"
              description="Belum ada mahasiswa yang menerima tugas akademik ini."
            />
          ) : (
            <div className="table-responsive">
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>NPM</th>
                    <th>Nama Mahasiswa</th>
                    <th>Status</th>
                    <th>Diubah Oleh</th>
                    <th>Waktu Ubah</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.progress.map((row) => (
                    <tr key={row.id_progress.toString()}>
                      <td className="font-monospace small">{row.mahasiswa.npm}</td>
                      <td className="fw-semibold">{row.mahasiswa.nama_lengkap}</td>
                      <td>
                        <StatusBadge
                          label={row.statusTugas.nama_status}
                          variant={
                            row.statusTugas.nama_status === 'Selesai'
                              ? 'success'
                              : row.statusTugas.nama_status === 'Sedang Dikerjakan'
                                ? 'primary'
                                : 'warning'
                          }
                        />
                      </td>
                      <td className="small text-secondary">
                        @{row.diubahOleh.username} ({row.diubahOleh.role})
                      </td>
                      <td className="small">{formatJakartaDateTime(row.tanggal_ubah)}</td>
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

