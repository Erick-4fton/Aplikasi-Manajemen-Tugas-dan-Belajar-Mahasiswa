import { AppShell } from '@/components/layout/AppShell';
import { StudyActivityForm } from '@/components/student/StudyActivityForm';
import { requirePageSession } from '@/lib/page-auth';
import { getStudyActivityFormMeta } from '@/modules/study-activities/service';

export const dynamic = 'force-dynamic';

export default async function CreateStudyActivityPage() {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const meta = await getStudyActivityFormMeta(session.user);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Tambah Aktivitas Belajar"
      initialTheme={initialTheme}
    >
      <StudyActivityForm
        mode="create"
        statuses={meta.statuses.map((s) => ({
          id: s.id_status_belajar.toString(),
          label: s.nama_status,
        }))}
        courses={meta.courses.map((c) => ({
          id: c.id_mata_kuliah.toString(),
          label: `${c.kode_mata_kuliah} — ${c.nama_mata_kuliah}`,
        }))}
        defaultStatusId={meta.defaultStatusId?.toString() ?? ''}
      />
    </AppShell>
  );
}

