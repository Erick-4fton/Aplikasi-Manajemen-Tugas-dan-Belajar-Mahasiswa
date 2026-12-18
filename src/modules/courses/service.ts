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
import { assertPolicy } from '@/modules/auth/policy';
import type { AuthenticatedUser } from '@/modules/auth/types';
import { coursePolicy } from '@/modules/courses/policy';
import {
  courseQuerySchema,
  createCourseSchema,
  updateAdminCourseSchema,
  updateAssignedCourseSchema,
} from '@/modules/courses/schemas';

const LECTURER_SUMMARY_SELECT = {
  id_guru_dosen: true,
  nip_guru: true,
  nama_lengkap: true,
  is_archived: true,
} as const;

async function ensureActiveLecturer(lecturerId: bigint) {
  const lecturer = await prisma.guruDosen.findUnique({
    where: { id_guru_dosen: lecturerId },
    select: { id_guru_dosen: true, is_archived: true },
  });

  if (!lecturer || lecturer.is_archived) {
    throw new ValidationError('Dosen pengampu tidak valid atau sudah diarsipkan.', {
      guru_dosen_id: ['Pilih guru/dosen aktif yang tidak diarsipkan.'],
    });
  }
}

/**
 * Mengambil daftar mata kuliah untuk Admin dengan filter arsip, dosen, dan pencarian.
 */
export async function listCoursesForAdmin(actor: AuthenticatedUser, rawQuery: unknown) {
  assertPolicy(coursePolicy.manage(actor));
  const query = validateWithZod(courseQuerySchema, rawQuery ?? {});

  const where: Prisma.MataKuliahWhereInput = {};
  if (query.archived === 'active') {
    where.is_archived = false;
  } else if (query.archived === 'archived') {
    where.is_archived = true;
  }

  if (query.guru_dosen_id) {
    const parsedLecturerId = parseBigIntId(query.guru_dosen_id);
    if (parsedLecturerId === null) {
      throw new ValidationError('Filter guru_dosen_id tidak valid.', {
        guru_dosen_id: ['ID dosen tidak valid.'],
      });
    }
    where.guru_dosen_id = parsedLecturerId;
  }

  if (query.search) {
    where.OR = [
      { kode_mata_kuliah: { contains: query.search } },
      { nama_mata_kuliah: { contains: query.search } },
      { guruDosen: { nama_lengkap: { contains: query.search } } },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    prisma.mataKuliah.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ is_archived: 'asc' }, { kode_mata_kuliah: 'asc' }],
      include: {
        guruDosen: { select: LECTURER_SUMMARY_SELECT },
        _count: {
          select: {
            enrollments: true,
            tugas: true,
          },
        },
      },
    }),
    prisma.mataKuliah.count({ where }),
  ]);

  return {
    items,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

/**
 * Mengambil detail satu mata kuliah untuk Admin termasuk `row_version` (`AD-07`).
 */
export async function getCourseForAdmin(actor: AuthenticatedUser, courseId: bigint) {
  assertPolicy(coursePolicy.manage(actor));

  const course = await prisma.mataKuliah.findUnique({
    where: { id_mata_kuliah: courseId },
    include: {
      guruDosen: { select: LECTURER_SUMMARY_SELECT },
      _count: {
        select: {
          enrollments: true,
          tugas: true,
        },
      },
    },
  });

  if (!course) {
    throw new NotFoundError('Mata kuliah tidak ditemukan.');
  }

  return course;
}

/**
 * Membuat mata kuliah baru oleh Admin dan menetapkannya ke dosen aktif (`is_archived = false`).
 */
export async function createCourse(actor: AuthenticatedUser, rawInput: unknown) {
  assertPolicy(coursePolicy.manage(actor));
  const input = validateWithZod(createCourseSchema, rawInput);

  const [existingCode] = await Promise.all([
    prisma.mataKuliah.findUnique({
      where: { kode_mata_kuliah: input.kode_mata_kuliah },
      select: { id_mata_kuliah: true },
    }),
    ensureActiveLecturer(input.guru_dosen_id),
  ]);

  if (existingCode) {
    throw new ValidationError('Kode mata kuliah sudah terdaftar.', {
      kode_mata_kuliah: ['Kode mata kuliah sudah digunakan.'],
    });
  }

  const now = new Date();
  return prisma.mataKuliah.create({
    data: {
      kode_mata_kuliah: input.kode_mata_kuliah,
      nama_mata_kuliah: input.nama_mata_kuliah,
      guru_dosen_id: input.guru_dosen_id,
      is_archived: false,
      tanggal_arsip: null,
      row_version: 1,
      created_at: now,
      updated_at: now,
    },
    include: {
      guruDosen: { select: LECTURER_SUMMARY_SELECT },
    },
  });
}

/**
 * Memperbarui mata kuliah oleh Admin dengan optimistic locking (`row_version` -> `409 Conflict`).
 */
export async function updateCourseByAdmin(
  actor: AuthenticatedUser,
  courseId: bigint,
  rawInput: unknown
) {
  const existing = await prisma.mataKuliah.findUnique({
    where: { id_mata_kuliah: courseId },
    select: {
      id_mata_kuliah: true,
      guru_dosen_id: true,
      is_archived: true,
    },
  });

  if (!existing) {
    throw new NotFoundError('Mata kuliah tidak ditemukan.');
  }

  assertPolicy(
    coursePolicy.update(actor, {
      guruDosenId: existing.guru_dosen_id,
      isArchived: existing.is_archived,
    })
  );

  const input = validateWithZod(updateAdminCourseSchema, rawInput);

  const [duplicateCode] = await Promise.all([
    prisma.mataKuliah.findFirst({
      where: {
        kode_mata_kuliah: input.kode_mata_kuliah,
        id_mata_kuliah: { not: courseId },
      },
      select: { id_mata_kuliah: true },
    }),
    ensureActiveLecturer(input.guru_dosen_id),
  ]);

  if (duplicateCode) {
    throw new ValidationError('Kode mata kuliah sudah terdaftar.', {
      kode_mata_kuliah: ['Kode mata kuliah sudah digunakan mata kuliah lain.'],
    });
  }

  await prisma.$transaction(async (tx) => {
    const result = await tx.mataKuliah.updateMany({
      where: {
        id_mata_kuliah: courseId,
        row_version: input.row_version,
        is_archived: false,
      },
      data: {
        kode_mata_kuliah: input.kode_mata_kuliah,
        nama_mata_kuliah: input.nama_mata_kuliah,
        guru_dosen_id: input.guru_dosen_id,
        row_version: { increment: 1 },
        updated_at: new Date(),
      },
    });

    if (result.count === 0) {
      throw new ConflictError(
        'Data mata kuliah telah diubah pada sesi lain. Muat ulang halaman sebelum menyimpan kembali.'
      );
    }
  });

  return prisma.mataKuliah.findUniqueOrThrow({
    where: { id_mata_kuliah: courseId },
    include: {
      guruDosen: { select: LECTURER_SUMMARY_SELECT },
    },
  });
}

/**
 * Mengarsipkan mata kuliah secara soft-archive (`T-ARCH-02`).
 */
export async function archiveCourse(actor: AuthenticatedUser, courseId: bigint) {
  assertPolicy(coursePolicy.archive(actor));

  const existing = await prisma.mataKuliah.findUnique({
    where: { id_mata_kuliah: courseId },
    select: { id_mata_kuliah: true, is_archived: true },
  });

  if (!existing) {
    throw new NotFoundError('Mata kuliah tidak ditemukan.');
  }

  if (existing.is_archived) {
    return prisma.mataKuliah.findUniqueOrThrow({
      where: { id_mata_kuliah: courseId },
      include: { guruDosen: { select: LECTURER_SUMMARY_SELECT } },
    });
  }

  const now = new Date();
  return prisma.mataKuliah.update({
    where: { id_mata_kuliah: courseId },
    data: {
      is_archived: true,
      tanggal_arsip: now,
      updated_at: now,
    },
    include: {
      guruDosen: { select: LECTURER_SUMMARY_SELECT },
    },
  });
}

/**
 * Mengambil daftar mata kuliah yang diampu oleh Guru/Dosen login.
 */
export async function listCoursesForLecturer(actor: AuthenticatedUser, rawQuery: unknown) {
  if (!actor.isActive || actor.role !== 'guru_dosen' || !actor.guruDosenId) {
    throw new ForbiddenError('Hanya Guru/Dosen aktif yang dapat mengakses mata kuliah ini.');
  }

  const query = validateWithZod(courseQuerySchema, rawQuery ?? {});
  const where: Prisma.MataKuliahWhereInput = {
    guru_dosen_id: actor.guruDosenId,
  };

  if (query.archived === 'active') {
    where.is_archived = false;
  } else if (query.archived === 'archived') {
    where.is_archived = true;
  }

  if (query.search) {
    where.OR = [
      { kode_mata_kuliah: { contains: query.search } },
      { nama_mata_kuliah: { contains: query.search } },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    prisma.mataKuliah.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ is_archived: 'asc' }, { kode_mata_kuliah: 'asc' }],
      include: {
        guruDosen: { select: LECTURER_SUMMARY_SELECT },
        enrollments: {
          where: { status: 'Terdaftar' },
          select: { id_mahasiswa_mata_kuliah: true },
        },
        tugas: {
          where: { task_type: 'academic', is_archived: false },
          select: { id_tugas: true },
        },
      },
    }),
    prisma.mataKuliah.count({ where }),
  ]);

  return {
    items: items.map(({ enrollments, tugas, ...course }) => ({
      ...course,
      activeEnrollmentCount: enrollments.length,
      academicTaskCount: tugas.length,
    })),
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

/**
 * Mengambil detail mata kuliah yang diampu Guru/Dosen (`404` bila milik dosen lain).
 */
export async function getCourseForLecturer(actor: AuthenticatedUser, courseId: bigint) {
  const course = await prisma.mataKuliah.findUnique({
    where: { id_mata_kuliah: courseId },
    include: {
      guruDosen: { select: LECTURER_SUMMARY_SELECT },
      enrollments: {
        where: { status: 'Terdaftar' },
        orderBy: { id_mahasiswa_mata_kuliah: 'desc' },
        include: {
          mahasiswa: {
            select: {
              id_mahasiswa: true,
              npm: true,
              nama_lengkap: true,
              is_archived: true,
            },
          },
        },
      },
      tugas: {
        where: { task_type: 'academic', is_archived: false },
        orderBy: { deadline: 'asc' },
        select: {
          id_tugas: true,
          judul_tugas: true,
          deadline: true,
          is_closed: true,
          row_version: true,
        },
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

  return course;
}

/**
 * Memperbarui hanya `nama_mata_kuliah` pada mata kuliah yang diampu Dosen + optimistic lock `row_version`.
 */
export async function updateCourseByLecturer(
  actor: AuthenticatedUser,
  courseId: bigint,
  rawInput: unknown
) {
  const existing = await prisma.mataKuliah.findUnique({
    where: { id_mata_kuliah: courseId },
    select: {
      id_mata_kuliah: true,
      guru_dosen_id: true,
      is_archived: true,
    },
  });

  if (!existing) {
    throw new NotFoundError('Mata kuliah tidak ditemukan.');
  }

  assertPolicy(
    coursePolicy.update(actor, {
      guruDosenId: existing.guru_dosen_id,
      isArchived: existing.is_archived,
    })
  );

  const input = validateWithZod(updateAssignedCourseSchema, rawInput);

  await prisma.$transaction(async (tx) => {
    const result = await tx.mataKuliah.updateMany({
      where: {
        id_mata_kuliah: courseId,
        guru_dosen_id: actor.guruDosenId!,
        row_version: input.row_version,
        is_archived: false,
      },
      data: {
        nama_mata_kuliah: input.nama_mata_kuliah,
        row_version: { increment: 1 },
        updated_at: new Date(),
      },
    });

    if (result.count === 0) {
      throw new ConflictError(
        'Data mata kuliah telah diubah pada sesi lain. Muat ulang halaman sebelum menyimpan kembali.'
      );
    }
  });

  return prisma.mataKuliah.findUniqueOrThrow({
    where: { id_mata_kuliah: courseId },
    include: {
      guruDosen: { select: LECTURER_SUMMARY_SELECT },
    },
  });
}

/**
 * Mengambil daftar mata kuliah aktif (`Terdaftar`) milik Mahasiswa login.
 */
export async function listCoursesForStudent(actor: AuthenticatedUser, rawQuery: unknown) {
  if (!actor.isActive || actor.role !== 'mahasiswa' || !actor.mahasiswaId) {
    throw new ForbiddenError('Hanya Mahasiswa aktif yang dapat mengakses mata kuliah ini.');
  }

  const query = validateWithZod(courseQuerySchema, rawQuery ?? {});
  const where: Prisma.EnrollmentWhereInput = {
    id_mahasiswa: actor.mahasiswaId,
    status: 'Terdaftar',
  };

  if (query.search) {
    where.mataKuliah = {
      OR: [
        { kode_mata_kuliah: { contains: query.search } },
        { nama_mata_kuliah: { contains: query.search } },
        { guruDosen: { nama_lengkap: { contains: query.search } } },
      ],
    };
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    prisma.enrollment.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [
        { tahun_akademik: 'desc' },
        { semester: 'desc' },
        { mataKuliah: { kode_mata_kuliah: 'asc' } },
      ],
      include: {
        mataKuliah: {
          include: {
            guruDosen: { select: LECTURER_SUMMARY_SELECT },
            tugas: {
              where: { task_type: 'academic', is_archived: false },
              select: { id_tugas: true, is_closed: true },
            },
          },
        },
      },
    }),
    prisma.enrollment.count({ where }),
  ]);

  return {
    items: items.map((enrollment) => ({
      enrollmentId: enrollment.id_mahasiswa_mata_kuliah,
      tahun_akademik: enrollment.tahun_akademik,
      semester: enrollment.semester,
      tanggal_daftar: enrollment.tanggal_daftar,
      status: enrollment.status,
      course: {
        id_mata_kuliah: enrollment.mataKuliah.id_mata_kuliah,
        kode_mata_kuliah: enrollment.mataKuliah.kode_mata_kuliah,
        nama_mata_kuliah: enrollment.mataKuliah.nama_mata_kuliah,
        is_archived: enrollment.mataKuliah.is_archived,
        guruDosen: enrollment.mataKuliah.guruDosen,
        openAcademicTaskCount: enrollment.mataKuliah.tugas.filter((t) => !t.is_closed).length,
        totalAcademicTaskCount: enrollment.mataKuliah.tugas.length,
      },
    })),
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

/**
 * Mengambil detail mata kuliah dan daftar tugas akademik untuk Mahasiswa terdaftar (`404` jika tidak terdaftar).
 */
export async function getCourseForStudent(actor: AuthenticatedUser, courseId: bigint) {
  if (!actor.isActive || actor.role !== 'mahasiswa' || !actor.mahasiswaId) {
    throw new ForbiddenError('Hanya Mahasiswa aktif yang dapat mengakses mata kuliah ini.');
  }

  const [course, activeEnrollment] = await Promise.all([
    prisma.mataKuliah.findUnique({
      where: { id_mata_kuliah: courseId },
      include: {
        guruDosen: { select: LECTURER_SUMMARY_SELECT },
      },
    }),
    prisma.enrollment.findFirst({
      where: {
        id_mata_kuliah: courseId,
        id_mahasiswa: actor.mahasiswaId,
        status: 'Terdaftar',
      },
      orderBy: [{ tahun_akademik: 'desc' }, { semester: 'desc' }],
    }),
  ]);

  if (!course) {
    throw new NotFoundError('Mata kuliah tidak ditemukan.');
  }

  assertPolicy(
    coursePolicy.view(actor, {
      guruDosenId: course.guru_dosen_id,
      isArchived: course.is_archived,
      enrolledByActor: Boolean(activeEnrollment),
    })
  );

  const academicTasks = await prisma.tugas.findMany({
    where: {
      id_mata_kuliah: courseId,
      task_type: 'academic',
      is_archived: false,
    },
    orderBy: [{ is_closed: 'asc' }, { deadline: 'asc' }],
    select: {
      id_tugas: true,
      judul_tugas: true,
      deskripsi: true,
      deadline: true,
      is_closed: true,
      prioritas: { select: { id_prioritas: true, nama_prioritas: true } },
      progres: {
        where: { id_mahasiswa: actor.mahasiswaId },
        select: {
          id_progress: true,
          tanggal_ubah: true,
          row_version: true,
          statusTugas: { select: { id_status: true, nama_status: true } },
        },
      },
    },
  });

  return {
    course,
    enrollment: activeEnrollment,
    academicTasks: academicTasks.map((task) => ({
      ...task,
      myProgress: task.progres[0] ?? null,
    })),
  };
}

