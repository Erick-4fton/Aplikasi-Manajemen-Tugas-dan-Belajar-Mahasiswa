import Link from 'next/link';
import { DashboardSummaryGrid } from '@/components/dashboard/DashboardSummaryGrid';
import { StudentDashboardWorkspace } from '@/components/dashboard/StudentDashboardWorkspace';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageSession } from '@/lib/page-auth';
import { getStudentDashboardData } from '@/modules/dashboard/service';

export const dynamic = 'force-dynamic';

export default async function StudentDashboardPage() {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const data = await getStudentDashboardData(session.user);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Dashboard Mahasiswa"
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 className="h6 fw-bold mb-0">
            Selamat datang, {session.user.namaLengkap}
          </h2>
          <p className="text-secondary small mb-0">
            Pantau prioritas tugas akademik, tugas pribadi, dan jadwal belajar Anda dalam satu
            layar.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link href="/notifications" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-bell me-1" aria-hidden="true" />
            Notifikasi ({data.unreadNotificationCount})
          </Link>
          <Link href="/mahasiswa/study-activities/create" className="btn btn-outline-primary btn-sm">
            <i className="bi bi-calendar-plus me-1" aria-hidden="true" />
            Jadwalkan Belajar
          </Link>
          <Link href="/mahasiswa/tasks/personal/create" className="btn btn-primary btn-sm">
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            Tambah Tugas Pribadi
          </Link>
        </div>
      </div>

      <DashboardSummaryGrid cards={data.summary} />

      <StudentDashboardWorkspace
        tasks={data.unifiedTasks}
        studySessions={data.upcomingStudySessions}
      />

      <Link
        href="/mahasiswa/tasks/personal/create"
        className="app-mobile-fab d-lg-none"
        aria-label="Tugas Baru — Tambah tugas pribadi"
      >
        <i className="bi bi-plus-lg" aria-hidden="true" />
        <span>Tugas Baru</span>
      </Link>
    </AppShell>
  );
}
