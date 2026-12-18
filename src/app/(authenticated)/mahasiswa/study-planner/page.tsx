import { StudyPlannerClient } from '@/components/integrations/StudyPlannerClient';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageSession } from '@/lib/page-auth';
import { formatJakartaDate } from '@/lib/timezone';

export const dynamic = 'force-dynamic';

export default async function MahasiswaStudyPlannerPage() {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const currentWibYear = Number(formatJakartaDate(new Date()).slice(0, 4));

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Planner & Sistem Pakar Belajar"
      initialTheme={initialTheme}
    >
      <StudyPlannerClient initialYear={currentWibYear} />
    </AppShell>
  );
}
