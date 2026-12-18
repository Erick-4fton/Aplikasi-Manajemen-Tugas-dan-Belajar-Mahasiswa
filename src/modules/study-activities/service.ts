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
import { formatJakartaDate } from '@/lib/timezone';
import { assertPolicy } from '@/modules/auth/policy';
import type { AuthenticatedUser } from '@/modules/auth/types';
import { studyActivityPolicy } from '@/modules/study-activities/policy';
import {
  createStudyActivitySchema,
  studyFilterSchema,
  studyHistoryQuerySchema,
  updateStudyActivitySchema,
} from '@/modules/study-activities/schemas';

const STUDY_ACTIVITY_INCLUDE = {
  statusBelajar: { select: { id_status_belajar: true, nama_status: true } },
  mataKuliah: {
    select: {
      id_mata_kuliah: true,
      kode_mata_kuliah: true,
      nama_mata_kuliah: true,
      is_archived: true,
    },
  },
} as const;

function getTodayJakartaDateOnly(reference: Date = new Date()): Date {
  const ymd = formatJakartaDate(reference);
  return new Date(`${ymd}T00:00:00.000Z`);
}

async function resolveStudyStatusId(idStatusBelajar: bigint | null): Promise<bigint> {
  if (idStatusBelajar !== null) {
    const found = await prisma.statusBelajar.findUnique({
      where: { id_status_belajar: idStatusBelajar },
      select: { id_status_belajar: true },
    });
    if (!found) {
      throw new ValidationError('Status belajar tidak valid.', {
        id_status_belajar: ['Status belajar tidak ditemukan.'],
      });
    }
    return found.id_status_belajar;
  }

  const defaultStatus = await prisma.statusBelajar.findUnique({
    where: { nama_status: 'Direncanakan' },
    select: { id_status_belajar: true },
  });
  if (!defaultStatus) {
    throw new Error('Master status belajar default "Direncanakan" tidak ditemukan.');
  }
  return defaultStatus.id_status_belajar;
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
 * Mengambil master pilihan form aktivitas belajar (status belajar & mata kuliah terdaftar aktif).
 */
export async function getStudyActivityFormMeta(actor: AuthenticatedUser) {
  assertPolicy(studyActivityPolicy.viewAny(actor));

  const [statuses, enrollments] = await Promise.all([
    prisma.statusBelajar.findMany({ orderBy: { id_status_belajar: 'asc' } }),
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

  const defaultStatusId =
    statuses.find((s) => s.nama_status === 'Direncanakan')?.id_status_belajar ??
    statuses[0]?.id_status_belajar ??
    null;

  return {
    statuses,
    courses,
    defaultStatusId,
  };
}

/**
 * Mengambil daftar aktivitas belajar aktif milik Mahasiswa login (`403` untuk Dosen/Admin per `T-STUDY-03`).
 */
export async function listStudyActivities(actor: AuthenticatedUser, rawQuery: unknown) {
  assertPolicy(studyActivityPolicy.viewAny(actor));
  const query = validateWithZod(studyFilterSchema, rawQuery ?? {});

  let statusFilterId: bigint | null = null;
  if (query.id_status_belajar) {
    statusFilterId = parseBigIntId(query.id_status_belajar);
    if (statusFilterId === null) {
      throw new ValidationError('Filter status belajar tidak valid.', {
        id_status_belajar: ['ID status belajar tidak valid.'],
      });
    }
  }

  const where: Prisma.AktivitasBelajarWhereInput = {
    id_mahasiswa: actor.mahasiswaId!,
    is_archived: false,
    ...(statusFilterId ? { id_status_belajar: statusFilterId } : {}),
    ...(query.search ? { judul_aktivitas: { contains: query.search } } : {}),
  };

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    prisma.aktivitasBelajar.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ waktu_mulai: 'asc' }, { id_aktivitas: 'asc' }],
      include: STUDY_ACTIVITY_INCLUDE,
    }),
    prisma.aktivitasBelajar.count({ where }),
  ]);

  return {
    items,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

/**
 * Membuat aktivitas belajar pribadi baru (`durasi_menit >= 1`, `T-STUDY-01`, `T-STUDY-02`).
 */
export async function createStudyActivity(actor: AuthenticatedUser, rawInput: unknown) {
  assertPolicy(studyActivityPolicy.create(actor));
  const input = validateWithZod(createStudyActivitySchema, rawInput);

  const [statusBelajarId, courseId] = await Promise.all([
    resolveStudyStatusId(input.id_status_belajar),
    validateOptionalCourseId(input.id_mata_kuliah),
  ]);

  const now = new Date();
  return prisma.aktivitasBelajar.create({
    data: {
      id_mahasiswa: actor.mahasiswaId!,
      id_status_belajar: statusBelajarId,
      id_mata_kuliah: courseId,
      judul_aktivitas: input.judul_aktivitas,
      materi_belajar: input.materi_belajar,
      waktu_mulai: input.waktu_mulai,
      durasi_menit: input.durasi_menit,
      tanggal_dibuat: getTodayJakartaDateOnly(now),
      is_archived: false,
      tanggal_arsip: null,
      row_version: 1,
      created_at: now,
      updated_at: now,
    },
    include: STUDY_ACTIVITY_INCLUDE,
  });
}

/**
 * Mengambil detail aktivitas belajar milik sendiri (`404` bila milik orang lain / Dosen / Admin per `T-STUDY-03`, `T-STUDY-04`).
 */
export async function getStudyActivityById(
  actor: AuthenticatedUser,
  activityId: bigint
) {
  const activity = await prisma.aktivitasBelajar.findUnique({
    where: { id_aktivitas: activityId },
    include: STUDY_ACTIVITY_INCLUDE,
  });

  if (!activity) {
    throw new NotFoundError('Aktivitas belajar tidak ditemukan.');
  }

  assertPolicy(
    studyActivityPolicy.view(actor, {
      mahasiswaId: activity.id_mahasiswa,
      isArchived: activity.is_archived,
    })
  );

  return activity;
}

/**
 * Memperbarui aktivitas belajar pribadi dengan optimistic locking (`row_version` -> `409 Conflict`).
 */
export async function updateStudyActivity(
  actor: AuthenticatedUser,
  activityId: bigint,
  rawInput: unknown
) {
  const existing = await prisma.aktivitasBelajar.findUnique({
    where: { id_aktivitas: activityId },
    select: {
      id_aktivitas: true,
      id_mahasiswa: true,
      is_archived: true,
    },
  });

  if (!existing) {
    throw new NotFoundError('Aktivitas belajar tidak ditemukan.');
  }

  assertPolicy(
    studyActivityPolicy.update(actor, {
      mahasiswaId: existing.id_mahasiswa,
      isArchived: existing.is_archived,
    })
  );

  const input = validateWithZod(updateStudyActivitySchema, rawInput);
  const [statusBelajarId, courseId] = await Promise.all([
    resolveStudyStatusId(input.id_status_belajar),
    validateOptionalCourseId(input.id_mata_kuliah),
  ]);

  await prisma.$transaction(async (tx) => {
    const result = await tx.aktivitasBelajar.updateMany({
      where: {
        id_aktivitas: activityId,
        id_mahasiswa: actor.mahasiswaId!,
        is_archived: false,
        row_version: input.row_version,
      },
      data: {
        judul_aktivitas: input.judul_aktivitas,
        materi_belajar: input.materi_belajar,
        waktu_mulai: input.waktu_mulai,
        durasi_menit: input.durasi_menit,
        id_status_belajar: statusBelajarId,
        id_mata_kuliah: courseId,
        row_version: { increment: 1 },
        updated_at: new Date(),
      },
    });

    if (result.count === 0) {
      throw new ConflictError(
        'Data aktivitas belajar telah diubah pada sesi lain. Muat ulang halaman sebelum menyimpan kembali.'
      );
    }
  });

  return prisma.aktivitasBelajar.findUniqueOrThrow({
    where: { id_aktivitas: activityId },
    include: STUDY_ACTIVITY_INCLUDE,
  });
}

/**
 * Mengarsipkan aktivitas belajar milik sendiri secara soft-archive.
 */
export async function archiveStudyActivity(
  actor: AuthenticatedUser,
  activityId: bigint
) {
  const existing = await prisma.aktivitasBelajar.findUnique({
    where: { id_aktivitas: activityId },
    select: {
      id_aktivitas: true,
      id_mahasiswa: true,
      is_archived: true,
    },
  });

  if (!existing) {
    throw new NotFoundError('Aktivitas belajar tidak ditemukan.');
  }

  assertPolicy(
    studyActivityPolicy.archive(actor, {
      mahasiswaId: existing.id_mahasiswa,
      isArchived: existing.is_archived,
    })
  );

  if (existing.is_archived) {
    return prisma.aktivitasBelajar.findUniqueOrThrow({
      where: { id_aktivitas: activityId },
      include: STUDY_ACTIVITY_INCLUDE,
    });
  }

  const now = new Date();
  return prisma.aktivitasBelajar.update({
    where: { id_aktivitas: activityId },
    data: {
      is_archived: true,
      tanggal_arsip: now,
      updated_at: now,
    },
    include: STUDY_ACTIVITY_INCLUDE,
  });
}

/**
 * Mengambil riwayat aktivitas belajar yang sudah Selesai atau diarsipkan.
 */
export async function listStudyActivityHistory(
  actor: AuthenticatedUser,
  rawQuery: unknown
) {
  assertPolicy(studyActivityPolicy.viewAny(actor));
  const query = validateWithZod(studyHistoryQuerySchema, rawQuery ?? {});

  const where: Prisma.AktivitasBelajarWhereInput = {
    id_mahasiswa: actor.mahasiswaId!,
    OR: [
      { is_archived: true },
      { statusBelajar: { nama_status: 'Selesai' } },
    ],
    ...(query.search ? { judul_aktivitas: { contains: query.search } } : {}),
  };

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    prisma.aktivitasBelajar.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ updated_at: 'desc' }, { id_aktivitas: 'desc' }],
      include: STUDY_ACTIVITY_INCLUDE,
    }),
    prisma.aktivitasBelajar.count({ where }),
  ]);

  return {
    items,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

