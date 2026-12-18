import type { Prisma } from '@/generated/prisma/client';
import { formatJakartaDateTime } from '@/lib/timezone';

async function getInitialTaskStatusId(tx: Prisma.TransactionClient): Promise<bigint> {
  const defaultStatus = await tx.statusTugas.findUnique({
    where: { nama_status: 'Belum Dikerjakan' },
    select: { id_status: true },
  });

  if (!defaultStatus) {
    throw new Error('Status tugas awal "Belum Dikerjakan" tidak tersedia di database.');
  }

  return defaultStatus.id_status;
}

async function insertMissingProgressAndNotifications(
  tx: Prisma.TransactionClient,
  params: {
    task: {
      id_tugas: bigint;
      id_user: bigint;
      judul_tugas: string;
      deadline: Date;
    };
    courseCode: string;
    recipients: Array<{
      id_mahasiswa: bigint;
      id_user: bigint;
      is_archived: boolean;
      userActive: boolean;
    }>;
  }
): Promise<number> {
  if (params.recipients.length === 0) {
    return 0;
  }

  const [defaultStatusId, existingProgress] = await Promise.all([
    getInitialTaskStatusId(tx),
    tx.progresTugasAkademik.findMany({
      where: {
        id_tugas: params.task.id_tugas,
        id_mahasiswa: { in: params.recipients.map((r) => r.id_mahasiswa) },
      },
      select: { id_mahasiswa: true },
    }),
  ]);

  const existingStudentIds = new Set(existingProgress.map((row) => row.id_mahasiswa));
  const missingRecipients = params.recipients.filter(
    (recipient) => !existingStudentIds.has(recipient.id_mahasiswa)
  );

  if (missingRecipients.length === 0) {
    return 0;
  }

  const now = new Date();
  const createdProgress = await tx.progresTugasAkademik.createMany({
    data: missingRecipients.map((recipient) => ({
      id_tugas: params.task.id_tugas,
      id_mahasiswa: recipient.id_mahasiswa,
      id_status: defaultStatusId,
      id_user_diubah_oleh: params.task.id_user,
      tanggal_ubah: now,
      row_version: 1,
      created_at: now,
      updated_at: now,
    })),
    skipDuplicates: true,
  });

  const activeRecipients = missingRecipients.filter(
    (recipient) => !recipient.is_archived && recipient.userActive
  );

  if (createdProgress.count > 0 && activeRecipients.length > 0) {
    const deadlineLabel = formatJakartaDateTime(params.task.deadline);
    await tx.notifikasi.createMany({
      data: activeRecipients.map((recipient) => ({
        id_user: recipient.id_user,
        tipe: 'academic_task_assigned',
        judul: 'Tugas akademik baru',
        pesan: `Tugas "${params.task.judul_tugas}" untuk ${params.courseCode} telah didistribusikan. Deadline ${deadlineLabel}.`,
        resource_type: 'tugas',
        resource_id: params.task.id_tugas,
        is_read: false,
        read_at: null,
        dedup_key: `academic_task_assigned:${params.task.id_tugas}:${recipient.id_mahasiswa}`,
        tanggal_dibuat: now,
        created_at: now,
        updated_at: now,
      })),
      skipDuplicates: true,
    });
  }

  return createdProgress.count;
}

/**
 * Mendistribusikan progres awal (`Belum Dikerjakan`) secara batch tanpa N+1 query untuk
 * seluruh tugas akademik yang masih terbuka (`is_closed = false`, `is_archived = false`)
 * ketika enrollment baru dibuat atau direaktivasi menjadi `Terdaftar`.
 */
export async function distributeOpenAcademicTasksForEnrollment(
  tx: Prisma.TransactionClient,
  enrollmentId: bigint
): Promise<number> {
  const enrollment = await tx.enrollment.findUnique({
    where: { id_mahasiswa_mata_kuliah: enrollmentId },
    include: {
      mahasiswa: {
        select: {
          id_mahasiswa: true,
          id_user: true,
          is_archived: true,
          user: { select: { is_active: true } },
        },
      },
      mataKuliah: {
        select: {
          id_mata_kuliah: true,
          kode_mata_kuliah: true,
          is_archived: true,
        },
      },
    },
  });

  if (
    !enrollment ||
    enrollment.status !== 'Terdaftar' ||
    enrollment.mahasiswa.is_archived ||
    enrollment.mataKuliah.is_archived
  ) {
    return 0;
  }

  const openTasks = await tx.tugas.findMany({
    where: {
      id_mata_kuliah: enrollment.id_mata_kuliah,
      task_type: 'academic',
      is_closed: false,
      is_archived: false,
    },
    orderBy: { id_tugas: 'asc' },
    select: {
      id_tugas: true,
      id_user: true,
      judul_tugas: true,
      deadline: true,
    },
  });

  if (openTasks.length === 0) {
    return 0;
  }

  const [defaultStatusId, existingProgress] = await Promise.all([
    getInitialTaskStatusId(tx),
    tx.progresTugasAkademik.findMany({
      where: {
        id_mahasiswa: enrollment.mahasiswa.id_mahasiswa,
        id_tugas: { in: openTasks.map((task) => task.id_tugas) },
      },
      select: { id_tugas: true },
    }),
  ]);

  const existingTaskIds = new Set(existingProgress.map((row) => row.id_tugas));
  const missingTasks = openTasks.filter((task) => !existingTaskIds.has(task.id_tugas));

  if (missingTasks.length === 0) {
    return 0;
  }

  const now = new Date();
  const createdProgress = await tx.progresTugasAkademik.createMany({
    data: missingTasks.map((task) => ({
      id_tugas: task.id_tugas,
      id_mahasiswa: enrollment.mahasiswa.id_mahasiswa,
      id_status: defaultStatusId,
      id_user_diubah_oleh: task.id_user,
      tanggal_ubah: now,
      row_version: 1,
      created_at: now,
      updated_at: now,
    })),
    skipDuplicates: true,
  });

  if (createdProgress.count > 0 && enrollment.mahasiswa.user.is_active) {
    await tx.notifikasi.createMany({
      data: missingTasks.map((task) => ({
        id_user: enrollment.mahasiswa.id_user,
        tipe: 'academic_task_assigned',
        judul: 'Tugas akademik baru',
        pesan: `Tugas "${task.judul_tugas}" untuk ${enrollment.mataKuliah.kode_mata_kuliah} telah didistribusikan. Deadline ${formatJakartaDateTime(task.deadline)}.`,
        resource_type: 'tugas',
        resource_id: task.id_tugas,
        is_read: false,
        read_at: null,
        dedup_key: `academic_task_assigned:${task.id_tugas}:${enrollment.mahasiswa.id_mahasiswa}`,
        tanggal_dibuat: now,
        created_at: now,
        updated_at: now,
      })),
      skipDuplicates: true,
    });
  }

  return createdProgress.count;
}

/**
 * Mendistribusikan satu tugas akademik terbuka ke seluruh mahasiswa `Terdaftar`
 * dan non-arsip pada mata kuliah terkait secara idempotent (`T-ACAD-03`, `T-ACAD-04`, `T-ACAD-05`).
 */
export async function distributeAcademicTaskForCourse(
  tx: Prisma.TransactionClient,
  taskId: bigint
): Promise<number> {
  const task = await tx.tugas.findUnique({
    where: { id_tugas: taskId },
    select: {
      id_tugas: true,
      id_user: true,
      id_mata_kuliah: true,
      task_type: true,
      judul_tugas: true,
      deadline: true,
      is_closed: true,
      is_archived: true,
      mataKuliah: {
        select: {
          id_mata_kuliah: true,
          kode_mata_kuliah: true,
          is_archived: true,
        },
      },
    },
  });

  if (
    !task ||
    task.task_type !== 'academic' ||
    task.is_closed ||
    task.is_archived ||
    !task.id_mata_kuliah ||
    !task.mataKuliah ||
    task.mataKuliah.is_archived
  ) {
    return 0;
  }

  const enrollments = await tx.enrollment.findMany({
    where: {
      id_mata_kuliah: task.id_mata_kuliah,
      status: 'Terdaftar',
      mahasiswa: { is_archived: false },
    },
    orderBy: { id_mahasiswa: 'asc' },
    select: {
      id_mahasiswa: true,
      mahasiswa: {
        select: {
          id_mahasiswa: true,
          id_user: true,
          is_archived: true,
          user: { select: { is_active: true } },
        },
      },
    },
  });

  const seenStudentIds = new Set<bigint>();
  const recipients: Array<{
    id_mahasiswa: bigint;
    id_user: bigint;
    is_archived: boolean;
    userActive: boolean;
  }> = [];

  for (const enrollment of enrollments) {
    if (seenStudentIds.has(enrollment.id_mahasiswa)) {
      continue;
    }
    seenStudentIds.add(enrollment.id_mahasiswa);
    recipients.push({
      id_mahasiswa: enrollment.mahasiswa.id_mahasiswa,
      id_user: enrollment.mahasiswa.id_user,
      is_archived: enrollment.mahasiswa.is_archived,
      userActive: enrollment.mahasiswa.user.is_active,
    });
  }

  return insertMissingProgressAndNotifications(tx, {
    task,
    courseCode: task.mataKuliah.kode_mata_kuliah,
    recipients,
  });
}
