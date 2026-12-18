import type { Prisma } from '@/generated/prisma/client';
import { NotFoundError, ValidationError, validateWithZod } from '@/lib/errors';
import { prisma } from '@/lib/prisma';
import { buildPaginationMeta } from '@/lib/schemas';
import { formatJakartaDate } from '@/lib/timezone';
import { distributeOpenAcademicTasksForEnrollment } from '@/modules/academic-tasks/distribution';
import { assertPolicy } from '@/modules/auth/policy';
import type { AuthenticatedUser } from '@/modules/auth/types';
import { enrollmentPolicy } from '@/modules/enrollments/policy';
import {
  canTransitionEnrollmentStatus,
  createEnrollmentSchema,
  enrollmentQuerySchema,
  updateEnrollmentStatusSchema,
} from '@/modules/enrollments/schemas';

const ENROLLMENT_INCLUDE = {
  mahasiswa: {
    select: {
      id_mahasiswa: true,
      npm: true,
      nama_lengkap: true,
      is_archived: true,
    },
  },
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

/**
 * Mengambil daftar enrollment terpaginasi dengan filter status, semester, tahun akademik, dan pencarian.
 */
export async function listEnrollments(actor: AuthenticatedUser, rawQuery: unknown) {
  assertPolicy(enrollmentPolicy.manage(actor));
  const query = validateWithZod(enrollmentQuerySchema, rawQuery ?? {});

  const where: Prisma.EnrollmentWhereInput = {};
  if (query.status !== 'all') {
    where.status = query.status;
  }
  if (query.semester !== 'all') {
    where.semester = query.semester;
  }
  if (query.tahun_akademik) {
    where.tahun_akademik = query.tahun_akademik;
  }
  if (query.search) {
    where.OR = [
      { mahasiswa: { nama_lengkap: { contains: query.search } } },
      { mahasiswa: { npm: { contains: query.search } } },
      { mataKuliah: { kode_mata_kuliah: { contains: query.search } } },
      { mataKuliah: { nama_mata_kuliah: { contains: query.search } } },
    ];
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
        { id_mahasiswa_mata_kuliah: 'desc' },
      ],
      include: ENROLLMENT_INCLUDE,
    }),
    prisma.enrollment.count({ where }),
  ]);

  return {
    items,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

/**
 * Mendaftarkan Mahasiswa ke Mata Kuliah pada periode tertentu, atau mereaktivasi
 * enrollment berstatus `Dibatalkan`/`Selesai` tanpa menimpa `tanggal_daftar` (`REC-05`),
 * lalu mendistribusikan progres tugas akademik yang masih terbuka (`T-ENR-05`).
 */
export async function enrollStudent(actor: AuthenticatedUser, rawInput: unknown) {
  assertPolicy(enrollmentPolicy.manage(actor));
  const input = validateWithZod(createEnrollmentSchema, rawInput);

  return prisma.$transaction(async (tx) => {
    const [student, course] = await Promise.all([
      tx.mahasiswa.findUnique({
        where: { id_mahasiswa: input.id_mahasiswa },
        select: { id_mahasiswa: true, is_archived: true },
      }),
      tx.mataKuliah.findUnique({
        where: { id_mata_kuliah: input.id_mata_kuliah },
        select: { id_mata_kuliah: true, is_archived: true },
      }),
    ]);

    if (!student || student.is_archived) {
      throw new ValidationError(
        'Mahasiswa yang diarsipkan tidak dapat didaftarkan ke mata kuliah.',
        { id_mahasiswa: ['Mahasiswa tidak ditemukan atau sudah diarsipkan.'] }
      );
    }

    if (!course || course.is_archived) {
      throw new ValidationError(
        'Mata kuliah yang diarsipkan tidak dapat menerima enrollment baru.',
        { id_mata_kuliah: ['Mata kuliah tidak ditemukan atau sudah diarsipkan.'] }
      );
    }

    const existing = await tx.enrollment.findUnique({
      where: {
        id_mahasiswa_id_mata_kuliah_tahun_akademik_semester: {
          id_mahasiswa: input.id_mahasiswa,
          id_mata_kuliah: input.id_mata_kuliah,
          tahun_akademik: input.tahun_akademik,
          semester: input.semester,
        },
      },
    });

    const now = new Date();
    if (existing) {
      if (existing.status === 'Terdaftar') {
        throw new ValidationError(
          'Mahasiswa sudah terdaftar pada mata kuliah dan periode tersebut.',
          { id_mata_kuliah: ['Mahasiswa sudah terdaftar pada mata kuliah dan periode tersebut.'] }
        );
      }

      if (existing.status === 'Ditolak') {
        throw new ValidationError(
          'Enrollment berstatus Ditolak tidak dapat diaktifkan kembali.',
          { status: ['Enrollment berstatus Ditolak tidak dapat diaktifkan kembali.'] }
        );
      }

      const reactivated = await tx.enrollment.update({
        where: { id_mahasiswa_mata_kuliah: existing.id_mahasiswa_mata_kuliah },
        data: {
          status: 'Terdaftar',
          updated_at: now,
        },
        include: ENROLLMENT_INCLUDE,
      });

      const distributedCount = await distributeOpenAcademicTasksForEnrollment(
        tx,
        reactivated.id_mahasiswa_mata_kuliah
      );

      return {
        enrollment: reactivated,
        reactivated: true,
        distributedCount,
      };
    }

    const created = await tx.enrollment.create({
      data: {
        id_mahasiswa: input.id_mahasiswa,
        id_mata_kuliah: input.id_mata_kuliah,
        tahun_akademik: input.tahun_akademik,
        semester: input.semester,
        tanggal_daftar: getTodayJakartaDateOnly(now),
        status: 'Terdaftar',
        created_at: now,
        updated_at: now,
      },
      include: ENROLLMENT_INCLUDE,
    });

    const distributedCount = await distributeOpenAcademicTasksForEnrollment(
      tx,
      created.id_mahasiswa_mata_kuliah
    );

    return {
      enrollment: created,
      reactivated: false,
      distributedCount,
    };
  });
}

/**
 * Mengubah status enrollment dari `Terdaftar` menjadi `Dibatalkan` atau `Selesai` (`REC-04`).
 * Progres tugas akademik historis tetap dipertahankan (`T-ENR-04`).
 */
export async function updateEnrollmentStatus(
  actor: AuthenticatedUser,
  enrollmentId: bigint,
  rawInput: unknown
) {
  assertPolicy(enrollmentPolicy.manage(actor));
  const input = validateWithZod(updateEnrollmentStatusSchema, rawInput);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.enrollment.findUnique({
      where: { id_mahasiswa_mata_kuliah: enrollmentId },
    });

    if (!existing) {
      throw new NotFoundError('Data enrollment tidak ditemukan.');
    }

    if (!canTransitionEnrollmentStatus(existing.status, input.status)) {
      throw new ValidationError('Perubahan status enrollment tidak valid.', {
        status: [
          'Hanya enrollment berstatus Terdaftar yang dapat diubah menjadi Dibatalkan atau Selesai.',
        ],
      });
    }

    return tx.enrollment.update({
      where: { id_mahasiswa_mata_kuliah: enrollmentId },
      data: {
        status: input.status,
        updated_at: new Date(),
      },
      include: ENROLLMENT_INCLUDE,
    });
  });
}

