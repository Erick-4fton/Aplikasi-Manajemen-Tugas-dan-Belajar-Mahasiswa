import { AdminCoursesManager } from '@/components/admin/AdminCoursesManager';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageSession } from '@/lib/page-auth';
import { prisma } from '@/lib/prisma';
import { serializeBigInt } from '@/lib/serializer';
import { listCoursesForAdmin } from '@/modules/courses/service';

export const dynamic = 'force-dynamic';

export default async function AdminCoursesPage() {
  const { session, initialTheme } = await requirePageSession(['admin']);
  const [coursesResult, activeLecturers] = await Promise.all([
    listCoursesForAdmin(session.user, { page: 1, limit: 15 }),
    prisma.guruDosen.findMany({
      where: { is_archived: false },
      orderBy: { nama_lengkap: 'asc' },
      select: {
        id_guru_dosen: true,
        nip_guru: true,
        nama_lengkap: true,
      },
    }),
  ]);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Manajemen Mata Kuliah"
      initialTheme={initialTheme}
    >
      <AdminCoursesManager
        initialItems={serializeBigInt(coursesResult.items)}
        initialMeta={coursesResult.meta}
        activeLecturers={serializeBigInt(activeLecturers)}
      />
    </AppShell>
  );
}

