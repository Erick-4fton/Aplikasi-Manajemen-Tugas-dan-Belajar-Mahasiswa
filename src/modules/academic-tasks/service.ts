import type { Prisma } from '@/generated/prisma/client';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  validateWithZod,
} from '@/lib/errors';
import { prisma } from '@/lib/prisma';
import { buildPaginationMeta } from '@/lib/schemas';
import { parseBigIntId } from '@/lib/serializer';
import { distributeAcademicTaskForCourse } from '@/modules/academic-tasks/distribution';
import {
  academicProgressPolicy,
  academicTaskPolicy,
} from '@/modules/academic-tasks/policy';
import {
  academicTaskFilterSchema,
  correctAcademicProgressSchema,
  createAcademicTaskSchema,
  monitoringQuerySchema,
  progressListQuerySchema,
  updateAcademicProgressSchema,
  updateAcademicTaskSchema,
} from '@/modules/academic-tasks/schemas';
import { assertPolicy } from '@/modules/auth/policy';
import type { AuthenticatedUser } from '@/modules/auth/types';
import { coursePolicy } from '@/modules/courses/policy';

const COURSE_SUMMARY_SELECT = {
  id_mata_kuliah: true,
  kode_mata_kuliah: true,
  nama_mata_kuliah: true,
  guru_dosen_id: true,
  is_archived: true,
  guruDosen: {
    select: {
      id_guru_dosen: true,
      nip_guru: true,
      nama_lengkap: true,
    },
  },
} as const;

async function resolvePriorityId(idPrioritas: bigint | null): Promise<bigint> {
  if (idPrioritas !== null) {
    const found = await prisma.prioritas.findUnique({
      where: { id_prioritas: idPrioritas },
      select: { id_prioritas: true },
    });
    if (!found) {
      throw new ValidationError('Prioritas tugas tidak valid.', {
        id_prioritas: ['Prioritas tugas tidak ditemukan.'],
      });
    }
    return found.id_prioritas;
  }

  const defaultPriority = await prisma.prioritas.findUnique({
    where: { nama_prioritas: 'Sedang' },
    select: { id_prioritas: true },
  });
  if (!defaultPriority) {
    throw new Error('Master prioritas default "Sedang" tidak ditemukan.');
  }
  return defaultPriority.id_prioritas;
}

async function ensureValidStatusId(idStatus: bigint): Promise<bigint> {
  const found = await prisma.statusTugas.findUnique({
    where: { id_status: idStatus },
    select: { id_status: true },
  });
  if (!found) {
    throw new ValidationError('Status tugas tidak valid.', {
      id_status: ['Status tugas tidak ditemukan.'],
    });
  }
  return found.id_status;
}

/**
 * Mengambil opsi form tugas akademik untuk Guru/Dosen (mata kuliah diampu aktif & prioritas).
 */
export async function getLecturerAcademicTaskFormMeta(actor: AuthenticatedUser) {
  assertPolicy(academicTaskPolicy.viewAnyAcademic(actor));

  const [courses, priorities] = await Promise.all([
    prisma.mataKuliah.findMany({
      where: {
        guru_dosen_id: actor.guruDosenId!,
        is_archived: false,
      },
      orderBy: { kode_mata_kuliah: 'asc' },
      select: {
        id_mata_kuliah: true,
        kode_mata_kuliah: true,
        nama_mata_kuliah: true,
      },
    }),
    prisma.prioritas.findMany({ orderBy: { id_prioritas: 'asc' } }),
  ]);

  const defaultPriorityId =
    priorities.find((p) => p.nama_prioritas === 'Sedang')?.id_prioritas ??
    priorities[0]?.id_prioritas ??
    null;

  return { courses, priorities, defaultPriorityId };
}

/**
 * Mengambil daftar tugas akademik pada mata kuliah yang diampu Guru/Dosen.
 */
export async function listLecturerAcademicTasks(
  actor: AuthenticatedUser,
  rawQuery: unknown
) {
  assertPolicy(academicTaskPolicy.viewAnyAcademic(actor));
  const query = validateWithZod(academicTaskFilterSchema, rawQuery ?? {});

  let courseFilterId: bigint | null = null;
  if (query.id_mata_kuliah) {
    courseFilterId = parseBigIntId(query.id_mata_kuliah);
    if (courseFilterId === null) {
      throw new ValidationError('Filter mata kuliah tidak valid.', {
        id_mata_kuliah: ['ID mata kuliah tidak valid.'],
      });
    }
  }

  const where: Prisma.TugasWhereInput = {
    task_type: 'academic',
    mataKuliah: { guru_dosen_id: actor.guruDosenId! },
    ...(courseFilterId ? { id_mata_kuliah: courseFilterId } : {}),
    ...(query.status === 'open'
      ? { is_closed: false }
      : query.status === 'closed'
        ? { is_closed: true }
        : {}),
    ...(query.search ? { judul_tugas: { contains: query.search } } : {}),
  };

  const skip = (query.page - 1) * query.limit;
  const [tasks, total] = await Promise.all([
    prisma.tugas.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ created_at: 'desc' }, { id_tugas: 'desc' }],
      include: {
        mataKuliah: { select: COURSE_SUMMARY_SELECT },
        prioritas: { select: { id_prioritas: true, nama_prioritas: true } },
        progres: {
          select: {
            id_progress: true,
            statusTugas: { select: { nama_status: true } },
          },
        },
      },
    }),
    prisma.tugas.count({ where }),
  ]);

  return {
    items: tasks.map(({ progres, ...task }) => ({
      ...task,
      progressCount: progres.length,
      completedCount: progres.filter((p) => p.statusTugas.nama_status === 'Selesai').length,
    })),
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

/**
 * Membuat definisi tugas akademik baru pada mata kuliah yang diampu Dosen
 * dan mendistribusikan progres awal secara idempotent (`T-ACAD-01..05`).
 */
export async function createAcademicTask(actor: AuthenticatedUser, rawInput: unknown) {
  assertPolicy(academicTaskPolicy.viewAnyAcademic(actor));
  const input = validateWithZod(createAcademicTaskSchema, rawInput);

  const course = await prisma.mataKuliah.findUnique({
    where: { id_mata_kuliah: input.id_mata_kuliah },
    select: {
      id_mata_kuliah: true,
      guru_dosen_id: true,
      is_archived: true,
    },
  });

  if (!course) {
    throw new ValidationError('Mata kuliah tidak ditemukan.', {
      id_mata_kuliah: ['Mata kuliah tidak ditemukan.'],
    });
  }

  assertPolicy(academicTaskPolicy.createAcademic(actor, course.guru_dosen_id));

  if (course.is_archived) {
    throw new ValidationError(
      'Mata kuliah yang diarsipkan tidak dapat menerima tugas akademik baru.',
      { id_mata_kuliah: ['Mata kuliah sudah diarsipkan.'] }
    );
  }

  const priorityId = await resolvePriorityId(input.id_prioritas);
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const task = await tx.tugas.create({
      data: {
        id_mata_kuliah: course.id_mata_kuliah,
        id_prioritas: priorityId,
        id_status: null,
        id_user: actor.id,
        id_pembuat_guru_dosen: actor.guruDosenId!,
        id_mahasiswa_pemilik: null,
        task_type: 'academic',
        judul_tugas: input.judul_tugas,
        deskripsi: input.deskripsi,
        deadline: input.deadline,
        is_closed: false,
        is_archived: false,
        tanggal_arsip: null,
        row_version: 1,
        created_at: now,
        updated_at: now,
      },
      include: {
        mataKuliah: { select: COURSE_SUMMARY_SELECT },
        prioritas: { select: { id_prioritas: true, nama_prioritas: true } },
      },
    });

    const distributedCount = await distributeAcademicTaskForCourse(tx, task.id_tugas);

    return {
      task,
      distributedCount,
    };
  });
}

/**
 * Mengambil detail tugas akademik untuk Dosen pengampu (`404` bila milik dosen lain).
 */
export async function getAcademicTaskForLecturer(
  actor: AuthenticatedUser,
  taskId: bigint
) {
  const task = await prisma.tugas.findUnique({
    where: { id_tugas: taskId },
    include: {
      mataKuliah: { select: COURSE_SUMMARY_SELECT },
      prioritas: { select: { id_prioritas: true, nama_prioritas: true } },
      progres: {
        select: {
          id_progress: true,
          statusTugas: { select: { nama_status: true } },
        },
      },
    },
  });

  if (!task || !task.mataKuliah) {
    throw new NotFoundError('Tugas akademik tidak ditemukan.');
  }

  assertPolicy(
    academicTaskPolicy.view(actor, {
      taskType: task.task_type,
      courseLecturerId: task.mataKuliah.guru_dosen_id,
      isArchived: task.is_archived,
    })
  );

  const { progres, ...taskData } = task;
  return {
    ...taskData,
    progressCount: progres.length,
    completedCount: progres.filter((p) => p.statusTugas.nama_status === 'Selesai').length,
  };
}

/**
 * Memperbarui definisi tugas akademik oleh Dosen pengampu dengan `row_version` (`409 Conflict`).
 */
export async function updateAcademicTask(
  actor: AuthenticatedUser,
  taskId: bigint,
  rawInput: unknown
) {
  const existing = await prisma.tugas.findUnique({
    where: { id_tugas: taskId },
    select: {
      id_tugas: true,
      task_type: true,
      is_archived: true,
      mataKuliah: { select: { guru_dosen_id: true } },
    },
  });

  if (!existing) {
    throw new NotFoundError('Tugas akademik tidak ditemukan.');
  }

  assertPolicy(
    academicTaskPolicy.manageAcademic(actor, {
      taskType: existing.task_type,
      courseLecturerId: existing.mataKuliah?.guru_dosen_id ?? null,
      isArchived: existing.is_archived,
    })
  );

  const input = validateWithZod(updateAcademicTaskSchema, rawInput);
  const priorityId = await resolvePriorityId(input.id_prioritas);

  await prisma.$transaction(async (tx) => {
    const result = await tx.tugas.updateMany({
      where: {
        id_tugas: taskId,
        task_type: 'academic',
        is_archived: false,
        row_version: input.row_version,
      },
      data: {
        id_prioritas: priorityId,
        judul_tugas: input.judul_tugas,
        deskripsi: input.deskripsi,
        deadline: input.deadline,
        row_version: { increment: 1 },
        updated_at: new Date(),
      },
    });

    if (result.count === 0) {
      throw new ConflictError(
        'Data tugas akademik telah diubah pada sesi lain. Muat ulang halaman sebelum menyimpan kembali.'
      );
    }
  });

  return prisma.tugas.findUniqueOrThrow({
    where: { id_tugas: taskId },
    include: {
      mataKuliah: { select: COURSE_SUMMARY_SELECT },
      prioritas: { select: { id_prioritas: true, nama_prioritas: true } },
    },
  });
}

/**
 * Menutup tugas akademik (idempotent) dan menghentikan distribusi progres baru (`T-ACAD-07`).
 */
export async function closeAcademicTask(actor: AuthenticatedUser, taskId: bigint) {
  const existing = await prisma.tugas.findUnique({
    where: { id_tugas: taskId },
    select: {
      id_tugas: true,
      task_type: true,
      is_closed: true,
      is_archived: true,
      mataKuliah: { select: { guru_dosen_id: true } },
    },
  });

  if (!existing) {
    throw new NotFoundError('Tugas akademik tidak ditemukan.');
  }

  assertPolicy(
    academicTaskPolicy.manageAcademic(actor, {
      taskType: existing.task_type,
      courseLecturerId: existing.mataKuliah?.guru_dosen_id ?? null,
      isArchived: existing.is_archived,
    })
  );

  if (!existing.is_closed) {
    await prisma.tugas.update({
      where: { id_tugas: taskId },
      data: {
        is_closed: true,
        row_version: { increment: 1 },
        updated_at: new Date(),
      },
    });
  }

  return prisma.tugas.findUniqueOrThrow({
    where: { id_tugas: taskId },
    include: {
      mataKuliah: { select: COURSE_SUMMARY_SELECT },
      prioritas: { select: { id_prioritas: true, nama_prioritas: true } },
    },
  });
}

/**
 * Mengambil rekap progres tugas per mata kuliah yang diampu Dosen (`GD-07`, `REC-08`).
 */
export async function getCourseProgressOverviewForLecturer(
  actor: AuthenticatedUser,
  courseId: bigint
) {
  const course = await prisma.mataKuliah.findUnique({
    where: { id_mata_kuliah: courseId },
    include: {
      guruDosen: {
        select: { id_guru_dosen: true, nip_guru: true, nama_lengkap: true },
      },
    },
  });

  if (!course) {
    throw new NotFoundError('Mata kuliah tidak ditemukan.');
  }

  assertPolicy(
    coursePolicy.view(actor, {
      guruDosenId: course.guru_dosen_id,
      isArchived: course.is_archived,
    })
  );

  if (actor.role !== 'guru_dosen') {
    throw new ForbiddenError('Endpoint ini khusus untuk Guru/Dosen pengampu.');
  }

  const tasks = await prisma.tugas.findMany({
    where: {
      id_mata_kuliah: courseId,
      task_type: 'academic',
    },
    orderBy: [{ created_at: 'desc' }, { id_tugas: 'desc' }],
    include: {
      prioritas: { select: { id_prioritas: true, nama_prioritas: true } },
      progres: {
        select: {
          id_progress: true,
          statusTugas: { select: { nama_status: true } },
        },
      },
    },
  });

  return {
    course,
    tasks: tasks.map(({ progres, ...task }) => {
      const total = progres.length;
      const completed = progres.filter((p) => p.statusTugas.nama_status === 'Selesai').length;
      const inProgress = progres.filter(
        (p) => p.statusTugas.nama_status === 'Sedang Dikerjakan'
      ).length;
      const notStarted = progres.filter(
        (p) => p.statusTugas.nama_status === 'Belum Dikerjakan'
      ).length;
      return {
        ...task,
        stats: { total, completed, inProgress, notStarted },
      };
    }),
  };
}

/**
 * Mengambil daftar progres mahasiswa untuk satu tugas akademik bagi Dosen (`GD-08`).
 */
export async function listTaskProgressForLecturer(
  actor: AuthenticatedUser,
  taskId: bigint,
  rawQuery: unknown
) {
  const task = await prisma.tugas.findUnique({
    where: { id_tugas: taskId },
    include: {
      mataKuliah: { select: COURSE_SUMMARY_SELECT },
      prioritas: { select: { id_prioritas: true, nama_prioritas: true } },
    },
  });

  if (!task || !task.mataKuliah) {
    throw new NotFoundError('Tugas akademik tidak ditemukan.');
  }

  assertPolicy(
    academicTaskPolicy.view(actor, {
      taskType: task.task_type,
      courseLecturerId: task.mataKuliah.guru_dosen_id,
      isArchived: task.is_archived,
    })
  );

  if (actor.role !== 'guru_dosen') {
    throw new ForbiddenError('Hanya Guru/Dosen pengampu yang dapat mengelola progres.');
  }

  const query = validateWithZod(progressListQuerySchema, rawQuery ?? {});
  let statusFilterId: bigint | null = null;
  if (query.id_status) {
    statusFilterId = parseBigIntId(query.id_status);
    if (statusFilterId === null) {
      throw new ValidationError('Filter status tidak valid.', {
        id_status: ['ID status tidak valid.'],
      });
    }
  }

  const where: Prisma.ProgresTugasAkademikWhereInput = {
    id_tugas: taskId,
    ...(statusFilterId ? { id_status: statusFilterId } : {}),
    ...(query.search
      ? {
          mahasiswa: {
            OR: [
              { nama_lengkap: { contains: query.search } },
              { npm: { contains: query.search } },
            ],
          },
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;
  const [items, total, statuses] = await Promise.all([
    prisma.progresTugasAkademik.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ mahasiswa: { nama_lengkap: 'asc' } }, { id_progress: 'asc' }],
      include: {
        mahasiswa: {
          select: {
            id_mahasiswa: true,
            npm: true,
            nama_lengkap: true,
            is_archived: true,
          },
        },
        statusTugas: { select: { id_status: true, nama_status: true } },
        diubahOleh: { select: { id: true, username: true, role: true } },
      },
    }),
    prisma.progresTugasAkademik.count({ where }),
    prisma.statusTugas.findMany({ orderBy: { id_status: 'asc' } }),
  ]);

  return {
    task,
    items,
    statuses,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

/**
 * Mengambil definisi tugas akademik (read-only) dan progres milik Mahasiswa login (`ST-05`).
 */
export async function getAcademicTaskForStudent(
  actor: AuthenticatedUser,
  taskId: bigint
) {
  if (!actor.isActive || actor.role !== 'mahasiswa' || actor.mahasiswaId === null) {
    throw new ForbiddenError('Hanya Mahasiswa aktif yang dapat mengakses detail ini.');
  }

  const [task, progress, statuses] = await Promise.all([
    prisma.tugas.findUnique({
      where: { id_tugas: taskId },
      include: {
        mataKuliah: { select: COURSE_SUMMARY_SELECT },
        prioritas: { select: { id_prioritas: true, nama_prioritas: true } },
      },
    }),
    prisma.progresTugasAkademik.findUnique({
      where: {
        id_tugas_id_mahasiswa: {
          id_tugas: taskId,
          id_mahasiswa: actor.mahasiswaId,
        },
      },
      include: {
        statusTugas: { select: { id_status: true, nama_status: true } },
        diubahOleh: { select: { id: true, username: true, role: true } },
      },
    }),
    prisma.statusTugas.findMany({ orderBy: { id_status: 'asc' } }),
  ]);

  if (!task || !task.mataKuliah) {
    throw new NotFoundError('Tugas akademik tidak ditemukan.');
  }

  assertPolicy(
    academicTaskPolicy.view(actor, {
      taskType: task.task_type,
      courseLecturerId: task.mataKuliah.guru_dosen_id,
      isArchived: task.is_archived,
      studentHasProgress: Boolean(progress),
    })
  );

  return {
    task,
    progress: progress!,
    statuses,
  };
}

/**
 * Memperbarui progres tugas akademik milik Mahasiswa login (`T-ACAD-09`, `T-ACAD-10`, `T-ACAD-13`, `T-ACAD-15`).
 * `id_mahasiswa` selalu diambil dari `actor.mahasiswaId`.
 */
export async function updateStudentAcademicProgress(
  actor: AuthenticatedUser,
  taskId: bigint,
  rawInput: unknown
) {
  if (!actor.isActive || actor.role !== 'mahasiswa' || actor.mahasiswaId === null) {
    throw new ForbiddenError('Hanya Mahasiswa aktif yang dapat memperbarui progres.');
  }

  const progress = await prisma.progresTugasAkademik.findUnique({
    where: {
      id_tugas_id_mahasiswa: {
        id_tugas: taskId,
        id_mahasiswa: actor.mahasiswaId,
      },
    },
    include: {
      tugas: {
        select: {
          id_tugas: true,
          task_type: true,
          is_closed: true,
          is_archived: true,
          mataKuliah: { select: { guru_dosen_id: true } },
        },
      },
    },
  });

  if (!progress || !progress.tugas.mataKuliah || progress.tugas.task_type !== 'academic') {
    throw new NotFoundError('Progres tugas akademik tidak ditemukan.');
  }

  assertPolicy(
    academicProgressPolicy.updateByStudent(actor, {
      mahasiswaId: progress.id_mahasiswa,
      courseLecturerId: progress.tugas.mataKuliah.guru_dosen_id,
      taskIsClosed: progress.tugas.is_closed,
      taskIsArchived: progress.tugas.is_archived,
    })
  );

  const input = validateWithZod(updateAcademicProgressSchema, rawInput);
  await ensureValidStatusId(input.id_status);

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const result = await tx.progresTugasAkademik.updateMany({
      where: {
        id_progress: progress.id_progress,
        id_mahasiswa: actor.mahasiswaId!,
        row_version: input.row_version,
      },
      data: {
        id_status: input.id_status,
        id_user_diubah_oleh: actor.id,
        tanggal_ubah: now,
        row_version: { increment: 1 },
        updated_at: now,
      },
    });

    if (result.count === 0) {
      throw new ConflictError(
        'Progres tugas telah diubah pada sesi lain. Muat ulang halaman sebelum menyimpan kembali.'
      );
    }
  });

  return prisma.progresTugasAkademik.findUniqueOrThrow({
    where: { id_progress: progress.id_progress },
    include: {
      statusTugas: { select: { id_status: true, nama_status: true } },
      diubahOleh: { select: { id: true, username: true, role: true } },
    },
  });
}

/**
 * Mengoreksi progres mahasiswa oleh Guru/Dosen pengampu (diizinkan walau `is_closed = true` per `T-ACAD-14`,
 * ditolak jika `is_archived = true` per `T-ACAD-15`, ditolak `403` untuk Admin per `T-ACAD-12`).
 */
export async function correctAcademicProgressByLecturer(
  actor: AuthenticatedUser,
  progressId: bigint,
  rawInput: unknown
) {
  const progress = await prisma.progresTugasAkademik.findUnique({
    where: { id_progress: progressId },
    include: {
      tugas: {
        select: {
          id_tugas: true,
          task_type: true,
          is_closed: true,
          is_archived: true,
          mataKuliah: { select: { guru_dosen_id: true } },
        },
      },
    },
  });

  if (!progress || !progress.tugas.mataKuliah || progress.tugas.task_type !== 'academic') {
    throw new NotFoundError('Progres tugas akademik tidak ditemukan.');
  }

  assertPolicy(
    academicProgressPolicy.correctByLecturer(actor, {
      mahasiswaId: progress.id_mahasiswa,
      courseLecturerId: progress.tugas.mataKuliah.guru_dosen_id,
      taskIsClosed: progress.tugas.is_closed,
      taskIsArchived: progress.tugas.is_archived,
    })
  );

  const input = validateWithZod(correctAcademicProgressSchema, rawInput);
  await ensureValidStatusId(input.id_status);

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const result = await tx.progresTugasAkademik.updateMany({
      where: {
        id_progress: progressId,
        row_version: input.row_version,
      },
      data: {
        id_status: input.id_status,
        id_user_diubah_oleh: actor.id,
        tanggal_ubah: now,
        row_version: { increment: 1 },
        updated_at: now,
      },
    });

    if (result.count === 0) {
      throw new ConflictError(
        'Progres tugas telah diubah pada sesi lain. Muat ulang halaman sebelum menyimpan kembali.'
      );
    }
  });

  return prisma.progresTugasAkademik.findUniqueOrThrow({
    where: { id_progress: progressId },
    include: {
      mahasiswa: {
        select: { id_mahasiswa: true, npm: true, nama_lengkap: true },
      },
      statusTugas: { select: { id_status: true, nama_status: true } },
      diubahOleh: { select: { id: true, username: true, role: true } },
    },
  });
}

/**
 * Monitoring read-only seluruh tugas akademik untuk Admin (`AD-10`, tanpa akses data personal).
 */
export async function listAcademicMonitoringTasks(
  actor: AuthenticatedUser,
  rawQuery: unknown
) {
  assertPolicy(academicTaskPolicy.monitor(actor));
  const query = validateWithZod(monitoringQuerySchema, rawQuery ?? {});

  let courseFilterId: bigint | null = null;
  if (query.id_mata_kuliah) {
    courseFilterId = parseBigIntId(query.id_mata_kuliah);
    if (courseFilterId === null) {
      throw new ValidationError('Filter mata kuliah tidak valid.', {
        id_mata_kuliah: ['ID mata kuliah tidak valid.'],
      });
    }
  }

  const where: Prisma.TugasWhereInput = {
    task_type: 'academic',
    ...(courseFilterId ? { id_mata_kuliah: courseFilterId } : {}),
    ...(query.status === 'open'
      ? { is_closed: false }
      : query.status === 'closed'
        ? { is_closed: true }
        : {}),
    ...(query.search ? { judul_tugas: { contains: query.search } } : {}),
  };

  const skip = (query.page - 1) * query.limit;
  const [tasks, total] = await Promise.all([
    prisma.tugas.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ created_at: 'desc' }, { id_tugas: 'desc' }],
      select: {
        id_tugas: true,
        judul_tugas: true,
        deadline: true,
        is_closed: true,
        is_archived: true,
        created_at: true,
        mataKuliah: { select: COURSE_SUMMARY_SELECT },
        prioritas: { select: { id_prioritas: true, nama_prioritas: true } },
        progres: {
          select: {
            id_progress: true,
            statusTugas: { select: { nama_status: true } },
          },
        },
      },
    }),
    prisma.tugas.count({ where }),
  ]);

  return {
    items: tasks.map(({ progres, ...task }) => ({
      ...task,
      progressCount: progres.length,
      completedCount: progres.filter((p) => p.statusTugas.nama_status === 'Selesai').length,
    })),
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

/**
 * Detail monitoring read-only satu tugas akademik beserta progres mahasiswa untuk Admin (`AD-10`).
 * Mengembalikan `404` apabila ID merujuk tugas personal.
 */
export async function getAcademicMonitoringTaskDetail(
  actor: AuthenticatedUser,
  taskId: bigint,
  rawQuery: unknown = {}
) {
  assertPolicy(academicTaskPolicy.monitor(actor));
  const query = validateWithZod(progressListQuerySchema, rawQuery ?? {});

  const task = await prisma.tugas.findFirst({
    where: {
      id_tugas: taskId,
      task_type: 'academic',
    },
    select: {
      id_tugas: true,
      judul_tugas: true,
      deskripsi: true,
      deadline: true,
      is_closed: true,
      is_archived: true,
      created_at: true,
      mataKuliah: { select: COURSE_SUMMARY_SELECT },
      prioritas: { select: { id_prioritas: true, nama_prioritas: true } },
    },
  });

  if (!task) {
    throw new NotFoundError('Tugas akademik tidak ditemukan.');
  }

  const skip = (query.page - 1) * query.limit;
  const [progressItems, total] = await Promise.all([
    prisma.progresTugasAkademik.findMany({
      where: { id_tugas: taskId },
      skip,
      take: query.limit,
      orderBy: [{ mahasiswa: { nama_lengkap: 'asc' } }, { id_progress: 'asc' }],
      select: {
        id_progress: true,
        tanggal_ubah: true,
        mahasiswa: {
          select: { id_mahasiswa: true, npm: true, nama_lengkap: true },
        },
        statusTugas: { select: { id_status: true, nama_status: true } },
        diubahOleh: { select: { id: true, username: true, role: true } },
      },
    }),
    prisma.progresTugasAkademik.count({ where: { id_tugas: taskId } }),
  ]);

  return {
    task,
    progress: progressItems,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

