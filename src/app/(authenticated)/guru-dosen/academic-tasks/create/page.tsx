import { AppShell } from '@/components/layout/AppShell';
import { AcademicTaskForm } from '@/components/lecturer/AcademicTaskForm';
import { requirePageSession } from '@/lib/page-auth';
import { getLecturerAcademicTaskFormMeta } from '@/modules/academic-tasks/service';

export const dynamic = 'force-dynamic';

export default async function CreateAcademicTaskPage() {
  const { session, initialTheme } = await requirePageSession(['guru_dosen']);
  const meta = await getLecturerAcademicTaskFormMeta(session.user);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Buat Tugas Akademik"
      initialTheme={initialTheme}
    >
      <AcademicTaskForm
        mode="create"
        courses={meta.courses.map((c) => ({
          id: c.id_mata_kuliah.toString(),
          label: `${c.kode_mata_kuliah} — ${c.nama_mata_kuliah}`,
        }))}
        priorities={meta.priorities.map((p) => ({
          id: p.id_prioritas.toString(),
          label: p.nama_prioritas,
        }))}
        defaultPriorityId={meta.defaultPriorityId?.toString() ?? ''}
      />
    </AppShell>
  );
}

