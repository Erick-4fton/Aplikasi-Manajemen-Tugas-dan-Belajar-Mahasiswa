import Link from 'next/link';
import { DashboardSummaryGrid } from '@/components/dashboard/DashboardSummaryGrid';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageSession } from '@/lib/page-auth';
import { formatJakartaDateTime } from '@/lib/timezone';
import { getAdminDashboardData } from '@/modules/dashboard/service';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const { session, initialTheme } = await requirePageSession(['admin']);
  const data = await getAdminDashboardData(session.user);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Dashboard Admin"
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 className="h6 fw-bold mb-0">Ringkasan Administrasi Sistem</h2>
          <p className="text-secondary small mb-0">
            Kelola akun mahasiswa dan dosen, master mata kuliah, enrollment KRS, serta monitoring
            akademik read-only.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link href="/notifications" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-bell me-1" aria-hidden="true" />
            Notifikasi ({data.unreadNotificationCount})
          </Link>
          <Link href="/admin/lecturers" className="btn btn-outline-primary btn-sm">
            <i className="bi bi-person-badge me-1" aria-hidden="true" />
            Kelola Dosen
          </Link>
          <Link href="/admin/enrollments" className="btn btn-primary btn-sm">
            <i className="bi bi-card-checklist me-1" aria-hidden="true" />
            Kelola Enrollment
          </Link>
        </div>
      </div>

      <DashboardSummaryGrid cards={data.summary} />

      <div className="row g-3 g-xl-4 align-items-start">
        <div className="col-12 col-xl-8">
          <section className="app-card p-3 p-md-4">
            <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
              <h2 className="h6 fw-bold mb-0">{data.itemsTitle}</h2>
              <Link href="/admin/academic-monitoring" className="btn btn-link btn-sm p-0">
                Monitoring Lengkap &rarr;
              </Link>
            </div>

            {data.items.length === 0 ? (
              <EmptyState
                icon="bi-graph-up"
                title="Belum ada tugas akademik terbuka"
                description="Tugas akademik terbuka dari seluruh mata kuliah akan tampil di sini."
              />
            ) : (
              <div className="d-flex flex-column gap-2">
                {data.items.map((task) => (
                  <article
                    key={task.id_tugas.toString()}
                    className="app-card-subtle p-3 d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2"
                  >
                    <div className="min-w-0">
                      <div className="d-flex flex-wrap align-items-center gap-1 mb-1">
                        <span className="badge rounded-pill app-neutral-badge">Read-Only</span>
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

                    <div className="flex-shrink-0">
                      <Link
                        href={`/admin/academic-monitoring/tasks/${task.id_tugas.toString()}`}
                        className="btn btn-outline-primary btn-sm"
                      >
                        Lihat Detail
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="col-12 col-xl-4">
          <section className="app-card p-3 p-md-4">
            <h2 className="h6 fw-bold mb-2">Aksi Cepat &amp; Tata Kelola Privasi</h2>
            <p className="small text-secondary mb-3">
              Tugas pribadi dan aktivitas belajar mahasiswa bersifat privat dan tidak diakses
              melalui modul monitoring Admin.
            </p>
            <div className="d-grid gap-2">
              <Link href="/admin/students" className="btn btn-outline-primary btn-sm text-start">
                <i className="bi bi-people me-2" aria-hidden="true" />
                Kelola &amp; Arsip Akun Mahasiswa
              </Link>
              <Link href="/admin/courses" className="btn btn-outline-primary btn-sm text-start">
                <i className="bi bi-journals me-2" aria-hidden="true" />
                Master Mata Kuliah &amp; Pengampu
              </Link>
              <Link
                href="/admin/academic-monitoring"
                className="btn btn-outline-secondary btn-sm text-start"
              >
                <i className="bi bi-shield-check me-2" aria-hidden="true" />
                Audit Progres Akademik (Read-Only)
              </Link>
            </div>
          </section>
        </div>
      </div>

      <Link
        href="/admin/enrollments"
        className="app-mobile-fab d-lg-none"
        aria-label="Enrollment — Kelola enrollment mahasiswa"
      >
        <i className="bi bi-card-checklist" aria-hidden="true" />
        <span>Enrollment</span>
      </Link>
    </AppShell>
  );
}
