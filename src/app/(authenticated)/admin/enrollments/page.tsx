import { AdminEnrollmentsManager } from '@/components/admin/AdminEnrollmentsManager';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageSession } from '@/lib/page-auth';
import { prisma } from '@/lib/prisma';
import { serializeBigInt } from '@/lib/serializer';
import { listEnrollments } from '@/modules/enrollments/service';

export const dynamic = 'force-dynamic';

export default async function AdminEnrollmentsPage() {
  const { session, initialTheme } = await requirePageSession(['admin']);
  const [enrollmentsResult, activeStudents, activeCourses] = await Promise.all([
    listEnrollments(session.user, { page: 1, limit: 15 }),
    prisma.mahasiswa.findMany({
      where: { is_archived: false },
      orderBy: { nama_lengkap: 'asc' },
      select: { id_mahasiswa: true, npm: true, nama_lengkap: true },
    }),
    prisma.mataKuliah.findMany({
      where: { is_archived: false },
      orderBy: { kode_mata_kuliah: 'asc' },
      select: { id_mata_kuliah: true, kode_mata_kuliah: true, nama_mata_kuliah: true },
    }),
  ]);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Manajemen Enrollment"
      initialTheme={initialTheme}
    >
      <AdminEnrollmentsManager
        initialItems={serializeBigInt(enrollmentsResult.items)}
        initialMeta={enrollmentsResult.meta}
        activeStudents={serializeBigInt(activeStudents)}
        activeCourses={serializeBigInt(activeCourses)}
      />
    </AppShell>
  );
}

