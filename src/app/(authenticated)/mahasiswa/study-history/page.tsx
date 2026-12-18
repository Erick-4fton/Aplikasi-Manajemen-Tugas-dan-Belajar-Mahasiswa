import Link from 'next/link';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageSession } from '@/lib/page-auth';
import { formatJakartaDateTime } from '@/lib/timezone';
import { listStudyActivityHistory } from '@/modules/study-activities/service';

export const dynamic = 'force-dynamic';

export default async function StudyHistoryPage() {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const result = await listStudyActivityHistory(session.user, { page: 1, limit: 50 });

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Riwayat Aktivitas Belajar"
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-column gap-3">
        <div>
          <Link href="/mahasiswa/study-activities" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Kembali ke Aktivitas Belajar
          </Link>
        </div>

        <section className="app-card p-0 overflow-hidden">
          {result.items.length === 0 ? (
            <EmptyState
              icon="bi-clock-history"
              title="Belum ada riwayat belajar"
              description="Aktivitas belajar yang sudah selesai atau diarsipkan akan tampil di sini."
            />
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Judul Aktivitas</th>
                    <th>Mata Kuliah</th>
                    <th>Waktu Mulai</th>
                    <th>Durasi</th>
                    <th>Status</th>
                    <th className="text-end">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((activity) => (
                    <tr key={activity.id_aktivitas.toString()}>
                      <td className="fw-semibold">{activity.judul_aktivitas}</td>
                      <td className="small">
                        {activity.mataKuliah
                          ? `${activity.mataKuliah.kode_mata_kuliah} — ${activity.mataKuliah.nama_mata_kuliah}`
                          : 'Umum'}
                      </td>
                      <td className="small">{formatJakartaDateTime(activity.waktu_mulai)}</td>
                      <td className="small">{activity.durasi_menit} menit</td>
                      <td>
                        <div className="d-flex gap-1">
                          <StatusBadge
                            label={activity.statusBelajar.nama_status}
                            variant={
                              activity.statusBelajar.nama_status === 'Selesai'
                                ? 'success'
                                : 'secondary'
                            }
                          />
                          {activity.is_archived ? (
                            <StatusBadge label="Diarsipkan" variant="warning" />
                          ) : null}
                        </div>
                      </td>
                      <td className="text-end">
                        <Link
                          href={`/mahasiswa/study-activities/${activity.id_aktivitas.toString()}`}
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

