import { AppShell } from '@/components/layout/AppShell';
import { LecturerAcademicTasksManager } from '@/components/lecturer/LecturerAcademicTasksManager';
import { requirePageSession } from '@/lib/page-auth';
import { serializeBigInt } from '@/lib/serializer';
import {
  getLecturerAcademicTaskFormMeta,
  listLecturerAcademicTasks,
} from '@/modules/academic-tasks/service';

export const dynamic = 'force-dynamic';

export default async function LecturerAcademicTasksPage() {
  const { session, initialTheme } = await requirePageSession(['guru_dosen']);
  const [tasksResult, meta] = await Promise.all([
    listLecturerAcademicTasks(session.user, { page: 1, limit: 15 }),
    getLecturerAcademicTaskFormMeta(session.user),
  ]);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Tugas Akademik"
      initialTheme={initialTheme}
    >
      <LecturerAcademicTasksManager
        initialItems={serializeBigInt(tasksResult.items)}
        initialMeta={tasksResult.meta}
        courses={meta.courses.map((c) => ({
          id: c.id_mata_kuliah.toString(),
          label: `${c.kode_mata_kuliah} — ${c.nama_mata_kuliah}`,
        }))}
      />
    </AppShell>
  );
}

