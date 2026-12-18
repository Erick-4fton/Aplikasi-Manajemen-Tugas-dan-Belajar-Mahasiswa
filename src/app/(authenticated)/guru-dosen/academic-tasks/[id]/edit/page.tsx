import { notFound } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { AcademicTaskForm } from '@/components/lecturer/AcademicTaskForm';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId, serializeBigInt } from '@/lib/serializer';
import {
  getAcademicTaskForLecturer,
  getLecturerAcademicTaskFormMeta,
} from '@/modules/academic-tasks/service';
import { AuthGuardError } from '@/modules/auth/guard';

export const dynamic = 'force-dynamic';

export default async function EditAcademicTaskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, initialTheme } = await requirePageSession(['guru_dosen']);
  const { id } = await params;
  const taskId = parseBigIntId(id);
  if (!taskId) {
    notFound();
  }

  let task;
  try {
    task = await getAcademicTaskForLecturer(session.user, taskId);
  } catch (error) {
    if (
      error instanceof NotFoundError ||
      (error instanceof AuthGuardError && error.status === 404)
    ) {
      notFound();
    }
    throw error;
  }

  const meta = await getLecturerAcademicTaskFormMeta(session.user);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Edit Tugas Akademik"
      initialTheme={initialTheme}
    >
      <AcademicTaskForm
        mode="edit"
        courses={meta.courses.map((c) => ({
          id: c.id_mata_kuliah.toString(),
          label: `${c.kode_mata_kuliah} — ${c.nama_mata_kuliah}`,
        }))}
        priorities={meta.priorities.map((p) => ({
          id: p.id_prioritas.toString(),
          label: p.nama_prioritas,
        }))}
        defaultPriorityId={meta.defaultPriorityId?.toString() ?? ''}
        initialTask={serializeBigInt({
          id_tugas: task.id_tugas,
          id_mata_kuliah: task.id_mata_kuliah ?? BigInt(0),
          id_prioritas: task.id_prioritas,
          judul_tugas: task.judul_tugas,
          deskripsi: task.deskripsi,
          deadline: task.deadline,
          row_version: task.row_version,
          is_archived: task.is_archived,
        })}
      />
    </AppShell>
  );
}

