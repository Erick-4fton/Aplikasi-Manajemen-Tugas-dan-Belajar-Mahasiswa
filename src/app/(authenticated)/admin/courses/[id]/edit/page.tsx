import { notFound } from 'next/navigation';
import { AdminCourseEditForm } from '@/components/admin/AdminCourseEditForm';
import { AppShell } from '@/components/layout/AppShell';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { prisma } from '@/lib/prisma';
import { parseBigIntId, serializeBigInt } from '@/lib/serializer';
import { getCourseForAdmin } from '@/modules/courses/service';

export const dynamic = 'force-dynamic';

export default async function AdminCourseEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, initialTheme } = await requirePageSession(['admin']);
  const { id } = await params;
  const courseId = parseBigIntId(id);
  if (!courseId) {
    notFound();
  }

  let course;
  try {
    course = await getCourseForAdmin(session.user, courseId);
  } catch (error) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    throw error;
  }

  const activeLecturers = await prisma.guruDosen.findMany({
    where: { is_archived: false },
    orderBy: { nama_lengkap: 'asc' },
    select: {
      id_guru_dosen: true,
      nip_guru: true,
      nama_lengkap: true,
    },
  });

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle={`Edit Mata Kuliah — ${course.kode_mata_kuliah}`}
      initialTheme={initialTheme}
    >
      <AdminCourseEditForm
        initialCourse={serializeBigInt({
          id_mata_kuliah: course.id_mata_kuliah,
          kode_mata_kuliah: course.kode_mata_kuliah,
          nama_mata_kuliah: course.nama_mata_kuliah,
          guru_dosen_id: course.guru_dosen_id,
          is_archived: course.is_archived,
          row_version: course.row_version,
        })}
        activeLecturers={serializeBigInt(activeLecturers)}
      />
    </AppShell>
  );
}

