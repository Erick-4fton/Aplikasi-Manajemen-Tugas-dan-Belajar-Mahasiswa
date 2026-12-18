import type { Prisma } from '@/generated/prisma/client';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  validateWithZod,
} from '@/lib/errors';
import { prisma } from '@/lib/prisma';
import { buildPaginationMeta } from '@/lib/schemas';
import { parseBigIntId } from '@/lib/serializer';
import { assertPolicy } from '@/modules/auth/policy';
import type { AuthenticatedUser } from '@/modules/auth/types';
import { personalTaskPolicy } from '@/modules/personal-tasks/policy';
import {
  createPersonalTaskSchema,
  personalTaskHistoryQuerySchema,
  taskFilterSchema,
  updatePersonalTaskSchema,
} from '@/modules/personal-tasks/schemas';

const PERSONAL_TASK_INCLUDE = {
  prioritas: { select: { id_prioritas: true, nama_prioritas: true } },
  statusTugas: { select: { id_status: true, nama_status: true } },
  mataKuliah: {
    select: {
      id_mata_kuliah: true,
      kode_mata_kuliah: true,
      nama_mata_kuliah: true,
      is_archived: true,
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

async function resolveTaskStatusId(idStatus: bigint | null): Promise<bigint> {
  if (idStatus !== null) {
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

  const defaultStatus = await prisma.statusTugas.findUnique({
    where: { nama_status: 'Belum Dikerjakan' },
    select: { id_status: true },
  });
  if (!defaultStatus) {
    throw new Error('Master status tugas default "Belum Dikerjakan" tidak ditemukan.');
  }
  return defaultStatus.id_status;
}

async function validateOptionalCourseId(idMataKuliah: bigint | null): Promise<bigint | null> {
  if (idMataKuliah === null) {
    return null;
  }

  const course = await prisma.mataKuliah.findUnique({
    where: { id_mata_kuliah: idMataKuliah },
    select: { id_mata_kuliah: true, is_archived: true },
  });

  if (!course || course.is_archived) {
    throw new ValidationError('Mata kuliah tidak valid atau sudah diarsipkan.', {
      id_mata_kuliah: ['Pilih mata kuliah aktif yang valid.'],
    });
  }

  return course.id_mata_kuliah;
}

/**
 * Mengambil master pilihan form (prioritas, status tugas, dan mata kuliah terdaftar aktif).
 */
export async function getPersonalTaskFormMeta(actor: AuthenticatedUser) {
  assertPolicy(personalTaskPolicy.viewAny(actor));

  const [priorities, statuses, enrollments] = await Promise.all([
    prisma.prioritas.findMany({ orderBy: { id_prioritas: 'asc' } }),
    prisma.statusTugas.findMany({ orderBy: { id_status: 'asc' } }),
    prisma.enrollment.findMany({
      where: {
        id_mahasiswa: actor.mahasiswaId!,
        status: 'Terdaftar',
        mataKuliah: { is_archived: false },
      },
      orderBy: { mataKuliah: { kode_mata_kuliah: 'asc' } },
      select: {
        mataKuliah: {
          select: {
            id_mata_kuliah: true,
            kode_mata_kuliah: true,
            nama_mata_kuliah: true,
          },
        },
      },
    }),
  ]);

  const seenCourses = new Set<bigint>();
  const courses = enrollments
    .map((item) => item.mataKuliah)
    .filter((course) => {
      if (seenCourses.has(course.id_mata_kuliah)) {
        return false;
      }
      seenCourses.add(course.id_mata_kuliah);
      return true;
    });

  const defaultPriorityId =
    priorities.find((p) => p.nama_prioritas === 'Sedang')?.id_prioritas ??
    priorities[0]?.id_prioritas ??
    null;
  const defaultStatusId =
    statuses.find((s) => s.nama_status === 'Belum Dikerjakan')?.id_status ??
    statuses[0]?.id_status ??
    null;

  return {
    priorities,
    statuses,
    courses,
    defaultPriorityId,
    defaultStatusId,
  };
}

/**
 * Mengambil daftar tugas personal aktif dan progres tugas akademik aktif milik Mahasiswa.
 */
export async function listStudentTasks(actor: AuthenticatedUser, rawQuery: unknown) {
  assertPolicy(personalTaskPolicy.viewAny(actor));
  const query = validateWithZod(taskFilterSchema, rawQuery ?? {});

  let statusFilterId: bigint | null = null;
  if (query.id_status) {
    statusFilterId = parseBigIntId(query.id_status);
    if (statusFilterId === null) {
      throw new ValidationError('Filter status tidak valid.', {
        id_status: ['ID status tidak valid.'],
      });
    }
  }

  let priorityFilterId: bigint | null = null;
  if (query.id_prioritas) {
    priorityFilterId = parseBigIntId(query.id_prioritas);
    if (priorityFilterId === null) {
      throw new ValidationError('Filter prioritas tidak valid.', {
        id_prioritas: ['ID prioritas tidak valid.'],
      });
    }
  }

  const personalWhere: Prisma.TugasWhereInput = {
    id_mahasiswa_pemilik: actor.mahasiswaId!,
    task_type: 'personal',
    is_archived: false,
    ...(statusFilterId ? { id_status: statusFilterId } : {}),
    ...(priorityFilterId ? { id_prioritas: priorityFilterId } : {}),
    ...(query.search ? { judul_tugas: { contains: query.search } } : {}),
  };

  const academicWhere: Prisma.ProgresTugasAkademikWhereInput = {
    id_mahasiswa: actor.mahasiswaId!,
    ...(statusFilterId ? { id_status: statusFilterId } : {}),
    tugas: {
      task_type: 'academic',
      is_archived: false,
      ...(priorityFilterId ? { id_prioritas: priorityFilterId } : {}),
      ...(query.search ? { judul_tugas: { contains: query.search } } : {}),
    },
  };

  const skip = (query.page - 1) * query.limit;

  const [personalTasks, personalTotal, academicTasks] = await Promise.all([
    query.type === 'academic'
      ? Promise.resolve([])
      : prisma.tugas.findMany({
          where: personalWhere,
          skip,
          take: query.limit,
          orderBy: [{ deadline: 'asc' }, { id_tugas: 'asc' }],
          include: PERSONAL_TASK_INCLUDE,
        }),
    query.type === 'academic'
      ? Promise.resolve(0)
      : prisma.tugas.count({ where: personalWhere }),
    query.type === 'personal'
      ? Promise.resolve([])
      : prisma.progresTugasAkademik.findMany({
          where: academicWhere,
          orderBy: [{ tugas: { deadline: 'asc' } }, { id_progress: 'desc' }],
          take: 50,
          include: {
            statusTugas: { select: { id_status: true, nama_status: true } },
            tugas: {
              select: {
                id_tugas: true,
                judul_tugas: true,
                deadline: true,
                is_closed: true,
                is_archived: true,
                prioritas: { select: { id_prioritas: true, nama_prioritas: true } },
                mataKuliah: {
                  select: {
                    id_mata_kuliah: true,
                    kode_mata_kuliah: true,
                    nama_mata_kuliah: true,
                  },
                },
              },
            },
          },
        }),
  ]);

  return {
    items: personalTasks,
    personalTasks,
    academicTasks,
    meta: buildPaginationMeta(query.page, query.limit, personalTotal),
  };
}

/**
 * Membuat tugas personal baru milik Mahasiswa (`T-TASK-01`, `T-TASK-03`).
 */
export async function createPersonalTask(actor: AuthenticatedUser, rawInput: unknown) {
  assertPolicy(personalTaskPolicy.create(actor));
  const input = validateWithZod(createPersonalTaskSchema, rawInput);

  const [priorityId, statusId, courseId] = await Promise.all([
    resolvePriorityId(input.id_prioritas),
    resolveTaskStatusId(input.id_status),
    validateOptionalCourseId(input.id_mata_kuliah),
  ]);

  const now = new Date();
  return prisma.tugas.create({
    data: {
      id_user: actor.id,
      id_mahasiswa_pemilik: actor.mahasiswaId!,
      id_pembuat_guru_dosen: null,
      id_mata_kuliah: courseId,
      id_prioritas: priorityId,
      id_status: statusId,
      task_type: 'personal',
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
    include: PERSONAL_TASK_INCLUDE,
  });
}

/**
 * Mengambil detail tugas personal milik sendiri (`404` bila milik orang lain per `REC-12`).
 */
export async function getPersonalTaskById(actor: AuthenticatedUser, taskId: bigint) {
  const task = await prisma.tugas.findUnique({
    where: { id_tugas: taskId },
    include: PERSONAL_TASK_INCLUDE,
  });

  if (!task) {
    throw new NotFoundError('Tugas personal tidak ditemukan.');
  }

  assertPolicy(
    personalTaskPolicy.view(actor, {
      taskType: task.task_type,
      mahasiswaPemilikId: task.id_mahasiswa_pemilik,
      isArchived: task.is_archived,
    })
  );

  return task;
}

/**
 * Memperbarui tugas personal milik sendiri dengan optimistic locking (`row_version` -> `409 Conflict`).
 */
export async function updatePersonalTask(
  actor: AuthenticatedUser,
  taskId: bigint,
  rawInput: unknown
) {
  const existing = await prisma.tugas.findUnique({
    where: { id_tugas: taskId },
    select: {
      id_tugas: true,
      task_type: true,
      id_mahasiswa_pemilik: true,
      is_archived: true,
    },
  });

  if (!existing) {
    throw new NotFoundError('Tugas personal tidak ditemukan.');
  }

  assertPolicy(
    personalTaskPolicy.update(actor, {
      taskType: existing.task_type,
      mahasiswaPemilikId: existing.id_mahasiswa_pemilik,
      isArchived: existing.is_archived,
    })
  );

  const input = validateWithZod(updatePersonalTaskSchema, rawInput);
  const [priorityId, statusId, courseId] = await Promise.all([
    resolvePriorityId(input.id_prioritas),
    resolveTaskStatusId(input.id_status),
    validateOptionalCourseId(input.id_mata_kuliah),
  ]);

  await prisma.$transaction(async (tx) => {
    const result = await tx.tugas.updateMany({
      where: {
        id_tugas: taskId,
        id_mahasiswa_pemilik: actor.mahasiswaId!,
        task_type: 'personal',
        is_archived: false,
        row_version: input.row_version,
      },
      data: {
        judul_tugas: input.judul_tugas,
        deskripsi: input.deskripsi,
        deadline: input.deadline,
        id_prioritas: priorityId,
        id_status: statusId,
        id_mata_kuliah: courseId,
        row_version: { increment: 1 },
        updated_at: new Date(),
      },
    });

    if (result.count === 0) {
      throw new ConflictError(
        'Data tugas personal telah diubah pada sesi lain. Muat ulang halaman sebelum menyimpan kembali.'
      );
    }
  });

  return prisma.tugas.findUniqueOrThrow({
    where: { id_tugas: taskId },
    include: PERSONAL_TASK_INCLUDE,
  });
}

/**
 * Mengarsipkan tugas personal milik sendiri secara soft-archive (riwayat tetap tersimpan).
 */
export async function archivePersonalTask(actor: AuthenticatedUser, taskId: bigint) {
  const existing = await prisma.tugas.findUnique({
    where: { id_tugas: taskId },
    select: {
      id_tugas: true,
      task_type: true,
      id_mahasiswa_pemilik: true,
      is_archived: true,
    },
  });

  if (!existing) {
    throw new NotFoundError('Tugas personal tidak ditemukan.');
  }

  assertPolicy(
    personalTaskPolicy.archive(actor, {
      taskType: existing.task_type,
      mahasiswaPemilikId: existing.id_mahasiswa_pemilik,
      isArchived: existing.is_archived,
    })
  );

  if (existing.is_archived) {
    return prisma.tugas.findUniqueOrThrow({
      where: { id_tugas: taskId },
      include: PERSONAL_TASK_INCLUDE,
    });
  }

  const now = new Date();
  return prisma.tugas.update({
    where: { id_tugas: taskId },
    data: {
      is_archived: true,
      tanggal_arsip: now,
      updated_at: now,
    },
    include: PERSONAL_TASK_INCLUDE,
  });
}

/**
 * Mengambil riwayat tugas personal yang sudah Selesai atau diarsipkan (`T-TASK-05`).
 */
export async function listPersonalTaskHistory(
  actor: AuthenticatedUser,
  rawQuery: unknown
) {
  assertPolicy(personalTaskPolicy.viewAny(actor));
  const query = validateWithZod(personalTaskHistoryQuerySchema, rawQuery ?? {});

  const where: Prisma.TugasWhereInput = {
    id_mahasiswa_pemilik: actor.mahasiswaId!,
    task_type: 'personal',
    OR: [
      { is_archived: true },
      { statusTugas: { nama_status: 'Selesai' } },
    ],
    ...(query.search ? { judul_tugas: { contains: query.search } } : {}),
  };

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    prisma.tugas.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ updated_at: 'desc' }, { id_tugas: 'desc' }],
      include: PERSONAL_TASK_INCLUDE,
    }),
    prisma.tugas.count({ where }),
  ]);

  return {
    items,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

