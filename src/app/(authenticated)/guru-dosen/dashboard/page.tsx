import Link from 'next/link';
import { DashboardSummaryGrid } from '@/components/dashboard/DashboardSummaryGrid';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageSession } from '@/lib/page-auth';
import { formatJakartaDateTime } from '@/lib/timezone';
import { getLecturerDashboardData } from '@/modules/dashboard/service';

export const dynamic = 'force-dynamic';

export default async function LecturerDashboardPage() {
  const { session, initialTheme } = await requirePageSession(['guru_dosen']);
  const data = await getLecturerDashboardData(session.user);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Dashboard Guru / Dosen"
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 className="h6 fw-bold mb-0">
            Selamat datang, {session.user.namaLengkap}
          </h2>
          <p className="text-secondary small mb-0">
            Kelola distribusi tugas akademik dan pantau penyelesaian progres mahasiswa pada mata
            kuliah yang Anda ampu.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link href="/notifications" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-bell me-1" aria-hidden="true" />
            Notifikasi ({data.unreadNotificationCount})
          </Link>
          <Link href="/guru-dosen/courses" className="btn btn-outline-primary btn-sm">
            <i className="bi bi-journals me-1" aria-hidden="true" />
            Mata Kuliah Saya
          </Link>
          <Link href="/guru-dosen/academic-tasks/create" className="btn btn-primary btn-sm">
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            Buat Tugas Akademik
          </Link>
        </div>
      </div>

      <DashboardSummaryGrid cards={data.summary} />

      <section className="app-card p-3 p-md-4">
        <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
          <h2 className="h6 fw-bold mb-0">{data.itemsTitle}</h2>
          <Link href="/guru-dosen/academic-tasks" className="btn btn-link btn-sm p-0">
            Lihat Semua &rarr;
          </Link>
        </div>

        {data.items.length === 0 ? (
          <EmptyState
            icon="bi-clipboard-check"
            title="Belum ada tugas akademik"
            description="Buat tugas akademik pada mata kuliah yang Anda ampu untuk mendistribusikan progres ke mahasiswa."
            action={
              <Link href="/guru-dosen/academic-tasks/create" className="btn btn-primary btn-sm">
                Buat Tugas Akademik
              </Link>
            }
          />
        ) : (
          <div className="d-flex flex-column gap-2">
            {data.items.map((task) => (
              <article
                key={task.id_tugas.toString()}
                className="app-card-subtle p-3 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2"
              >
                <div className="min-w-0">
                  <div className="d-flex flex-wrap align-items-center gap-1 mb-1">
                    <StatusBadge
                      label={task.is_closed ? 'Ditutup' : 'Terbuka'}
                      variant={task.is_closed ? 'secondary' : 'success'}
                    />
                    <StatusBadge
                      label={`Prioritas ${task.prioritas.nama_prioritas}`}
                      variant="info"
                    />
                  </div>
                  <h3 className="h6 fw-semibold mb-1 text-break">{task.judul_tugas}</h3>
                  <div className="small text-secondary">
                    {task.mataKuliah
                      ? `${task.mataKuliah.kode_mata_kuliah} — ${task.mataKuliah.nama_mata_kuliah}`
                      : '—'}{' '}
                    &bull; Tenggat: <strong>{formatJakartaDateTime(task.deadline)}</strong>
                  </div>
                </div>

                <div className="d-flex flex-wrap gap-2 flex-shrink-0">
                  <Link
                    href={`/guru-dosen/academic-tasks/${task.id_tugas.toString()}/progress`}
                    className="btn btn-outline-primary btn-sm"
                  >
                    Pantau Progres
                  </Link>
                  <Link
                    href={`/guru-dosen/academic-tasks/${task.id_tugas.toString()}`}
                    className="btn btn-outline-secondary btn-sm"
                  >
                    Detail
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <Link
        href="/guru-dosen/academic-tasks/create"
        className="app-mobile-fab d-lg-none"
        aria-label="Tugas Akademik — Buat tugas akademik"
      >
        <i className="bi bi-plus-lg" aria-hidden="true" />
        <span>Tugas Akademik</span>
      </Link>
    </AppShell>
  );
}
