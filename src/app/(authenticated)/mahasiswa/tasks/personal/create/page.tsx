import { AppShell } from '@/components/layout/AppShell';
import { PersonalTaskForm } from '@/components/student/PersonalTaskForm';
import { requirePageSession } from '@/lib/page-auth';
import { getPersonalTaskFormMeta } from '@/modules/personal-tasks/service';

export const dynamic = 'force-dynamic';

export default async function CreatePersonalTaskPage() {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const meta = await getPersonalTaskFormMeta(session.user);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Tambah Tugas Pribadi"
      initialTheme={initialTheme}
    >
      <PersonalTaskForm
        mode="create"
        priorities={meta.priorities.map((p) => ({
          id: p.id_prioritas.toString(),
          label: p.nama_prioritas,
        }))}
        statuses={meta.statuses.map((s) => ({
          id: s.id_status.toString(),
          label: s.nama_status,
        }))}
        courses={meta.courses.map((c) => ({
          id: c.id_mata_kuliah.toString(),
          label: `${c.kode_mata_kuliah} — ${c.nama_mata_kuliah}`,
        }))}
        defaultPriorityId={meta.defaultPriorityId?.toString() ?? ''}
        defaultStatusId={meta.defaultStatusId?.toString() ?? ''}
      />
    </AppShell>
  );
}

