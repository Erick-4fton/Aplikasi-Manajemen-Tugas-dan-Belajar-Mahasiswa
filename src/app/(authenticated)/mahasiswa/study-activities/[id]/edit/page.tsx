import { notFound } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { StudyActivityForm } from '@/components/student/StudyActivityForm';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId, serializeBigInt } from '@/lib/serializer';
import { AuthGuardError } from '@/modules/auth/guard';
import {
  getStudyActivityById,
  getStudyActivityFormMeta,
} from '@/modules/study-activities/service';

export const dynamic = 'force-dynamic';

export default async function EditStudyActivityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const { id } = await params;
  const activityId = parseBigIntId(id);
  if (!activityId) {
    notFound();
  }

  let activity;
  try {
    activity = await getStudyActivityById(session.user, activityId);
  } catch (error) {
    if (
      error instanceof NotFoundError ||
      (error instanceof AuthGuardError && error.status === 404)
    ) {
      notFound();
    }
    throw error;
  }

  const meta = await getStudyActivityFormMeta(session.user);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Edit Aktivitas Belajar"
      initialTheme={initialTheme}
    >
      <StudyActivityForm
        mode="edit"
        statuses={meta.statuses.map((s) => ({
          id: s.id_status_belajar.toString(),
          label: s.nama_status,
        }))}
        courses={meta.courses.map((c) => ({
          id: c.id_mata_kuliah.toString(),
          label: `${c.kode_mata_kuliah} — ${c.nama_mata_kuliah}`,
        }))}
        defaultStatusId={meta.defaultStatusId?.toString() ?? ''}
        initialActivity={serializeBigInt({
          id_aktivitas: activity.id_aktivitas,
          judul_aktivitas: activity.judul_aktivitas,
          materi_belajar: activity.materi_belajar,
          waktu_mulai: activity.waktu_mulai,
          durasi_menit: activity.durasi_menit,
          id_status_belajar: activity.id_status_belajar,
          id_mata_kuliah: activity.id_mata_kuliah,
          row_version: activity.row_version,
          is_archived: activity.is_archived,
        })}
      />
    </AppShell>
  );
}

