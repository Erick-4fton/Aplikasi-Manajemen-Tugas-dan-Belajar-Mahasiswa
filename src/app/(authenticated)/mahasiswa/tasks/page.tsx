import { AppShell } from '@/components/layout/AppShell';
import { StudentTasksManager } from '@/components/student/StudentTasksManager';
import { requirePageSession } from '@/lib/page-auth';
import { serializeBigInt } from '@/lib/serializer';
import {
  getPersonalTaskFormMeta,
  listStudentTasks,
} from '@/modules/personal-tasks/service';

export const dynamic = 'force-dynamic';

export default async function StudentTasksPage() {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const [tasksResult, meta] = await Promise.all([
    listStudentTasks(session.user, { page: 1, limit: 15 }),
    getPersonalTaskFormMeta(session.user),
  ]);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Daftar Tugas"
      initialTheme={initialTheme}
    >
      <StudentTasksManager
        initialPersonalTasks={serializeBigInt(tasksResult.personalTasks)}
        initialAcademicTasks={serializeBigInt(tasksResult.academicTasks)}
        initialMeta={tasksResult.meta}
        priorities={meta.priorities.map((p) => ({
          id: p.id_prioritas.toString(),
          label: p.nama_prioritas,
        }))}
        statuses={meta.statuses.map((s) => ({
          id: s.id_status.toString(),
          label: s.nama_status,
        }))}
      />
    </AppShell>
  );
}

