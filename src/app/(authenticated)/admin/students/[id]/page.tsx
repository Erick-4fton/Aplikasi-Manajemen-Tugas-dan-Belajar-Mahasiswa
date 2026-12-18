import { notFound } from 'next/navigation';
import { AdminStudentDetailClient } from '@/components/admin/AdminStudentDetailClient';
import { AppShell } from '@/components/layout/AppShell';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId, serializeBigInt } from '@/lib/serializer';
import { getStudentById } from '@/modules/accounts/service';

export const dynamic = 'force-dynamic';

export default async function AdminStudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, initialTheme } = await requirePageSession(['admin']);
  const { id } = await params;
  const studentId = parseBigIntId(id);
  if (!studentId) {
    notFound();
  }

  let student;
  try {
    student = await getStudentById(session.user, studentId);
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
      pageTitle={`Detail Mahasiswa — ${student.nama_lengkap}`}
      initialTheme={initialTheme}
    >
      <AdminStudentDetailClient initialStudent={serializeBigInt(student)} />
    </AppShell>
  );
}

