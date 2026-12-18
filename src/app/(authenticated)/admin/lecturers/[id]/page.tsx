import { notFound } from 'next/navigation';
import { AdminLecturerDetailClient } from '@/components/admin/AdminLecturerDetailClient';
import { AppShell } from '@/components/layout/AppShell';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId, serializeBigInt } from '@/lib/serializer';
import { getLecturerById } from '@/modules/accounts/service';

export const dynamic = 'force-dynamic';

export default async function AdminLecturerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, initialTheme } = await requirePageSession(['admin']);
  const { id } = await params;
  const lecturerId = parseBigIntId(id);
  if (!lecturerId) {
    notFound();
  }

  let lecturer;
  try {
    lecturer = await getLecturerById(session.user, lecturerId);
  } catch (error) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    throw error;
  }

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle={`Detail Guru / Dosen — ${lecturer.nama_lengkap}`}
      initialTheme={initialTheme}
    >
      <AdminLecturerDetailClient initialLecturer={serializeBigInt(lecturer)} />
    </AppShell>
  );
}

