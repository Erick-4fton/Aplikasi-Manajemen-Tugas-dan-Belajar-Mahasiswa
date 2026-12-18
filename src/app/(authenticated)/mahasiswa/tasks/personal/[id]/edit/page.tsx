import { notFound } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { PersonalTaskForm } from '@/components/student/PersonalTaskForm';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId, serializeBigInt } from '@/lib/serializer';
import { AuthGuardError } from '@/modules/auth/guard';
import {
  getPersonalTaskById,
  getPersonalTaskFormMeta,
} from '@/modules/personal-tasks/service';

export const dynamic = 'force-dynamic';

export default async function EditPersonalTaskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const { id } = await params;
  const taskId = parseBigIntId(id);
  if (!taskId) {
    notFound();
  }

  let task;
  try {
    task = await getPersonalTaskById(session.user, taskId);
  } catch (error) {
    if (
      error instanceof NotFoundError ||
      (error instanceof AuthGuardError && error.status === 404)
    ) {
      notFound();
    }
    throw error;
  }

  const meta = await getPersonalTaskFormMeta(session.user);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Edit Tugas Pribadi"
      initialTheme={initialTheme}
    >
      <PersonalTaskForm
        mode="edit"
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
        initialTask={serializeBigInt({
          id_tugas: task.id_tugas,
          judul_tugas: task.judul_tugas,
          deskripsi: task.deskripsi,
          deadline: task.deadline,
          id_prioritas: task.id_prioritas,
          id_status: task.id_status,
          id_mata_kuliah: task.id_mata_kuliah,
          row_version: task.row_version,
          is_archived: task.is_archived,
        })}
      />
    </AppShell>
  );
}

