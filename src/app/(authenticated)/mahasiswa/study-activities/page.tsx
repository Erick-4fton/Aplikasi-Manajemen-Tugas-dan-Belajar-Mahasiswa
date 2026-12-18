import { AppShell } from '@/components/layout/AppShell';
import { StudentStudyActivitiesManager } from '@/components/student/StudentStudyActivitiesManager';
import { requirePageSession } from '@/lib/page-auth';
import { serializeBigInt } from '@/lib/serializer';
import {
  getStudyActivityFormMeta,
  listStudyActivities,
} from '@/modules/study-activities/service';

export const dynamic = 'force-dynamic';

export default async function StudentStudyActivitiesPage() {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const [activitiesResult, meta] = await Promise.all([
    listStudyActivities(session.user, { page: 1, limit: 15 }),
    getStudyActivityFormMeta(session.user),
  ]);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Aktivitas Belajar"
      initialTheme={initialTheme}
    >
      <StudentStudyActivitiesManager
        initialItems={serializeBigInt(activitiesResult.items)}
        initialMeta={activitiesResult.meta}
        statuses={meta.statuses.map((s) => ({
          id: s.id_status_belajar.toString(),
          label: s.nama_status,
        }))}
      />
    </AppShell>
  );
}

