import type { Prisma } from '@/generated/prisma/client';
import { revokeUserSessions } from '@/lib/auth-prisma-bridge';
import { NotFoundError, ValidationError, validateWithZod } from '@/lib/errors';
import { hashPassword } from '@/lib/password';
import { prisma } from '@/lib/prisma';
import {
  accountQuerySchema,
  createLecturerSchema,
  updateAccountNameSchema,
  updateAccountStatusSchema,
} from '@/modules/accounts/schemas';
import {
  lecturerAccountPolicy,
  studentAccountPolicy,
} from '@/modules/accounts/policy';
import { assertPolicy } from '@/modules/auth/policy';
import {
  TEMPORARY_PASSWORD_TTL_HOURS,
  generateTemporaryPassword,
  issueTemporaryPassword,
} from '@/modules/auth/service';
import type { AuthenticatedUser } from '@/modules/auth/types';

const SAFE_USER_SELECT = {
  id: true,
  username: true,
  role: true,
  is_active: true,
  must_change_password: true,
  temporary_password_expires_at: true,
  created_at: true,
  updated_at: true,
} as const;

function buildPaginationMeta(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

/**
 * Mengambil daftar akun Mahasiswa terpaginasi dengan filter arsip, status aktif, dan pencarian.
 */
export async function listStudents(actor: AuthenticatedUser, rawQuery: unknown) {
  assertPolicy(studentAccountPolicy.manage(actor));
  const query = validateWithZod(accountQuerySchema, rawQuery ?? {});

  const where: Prisma.MahasiswaWhereInput = {};
  if (query.archived === 'active') {
    where.is_archived = false;
  } else if (query.archived === 'archived') {
    where.is_archived = true;
  }

  if (query.active === 'active') {
    where.user = { is_active: true };
  } else if (query.active === 'inactive') {
    where.user = { is_active: false };
  }

  if (query.search) {
    where.OR = [
      { nama_lengkap: { contains: query.search } },
      { npm: { contains: query.search } },
      { user: { username: { contains: query.search } } },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    prisma.mahasiswa.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ is_archived: 'asc' }, { nama_lengkap: 'asc' }, { id_mahasiswa: 'asc' }],
      include: {
        user: { select: SAFE_USER_SELECT },
        _count: { select: { enrollments: true } },
      },
    }),
    prisma.mahasiswa.count({ where }),
  ]);

  return {
    items,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

/**
 * Mengambil detail akun Mahasiswa termasuk riwayat enrollment (`T-ACC`, `REC-12`).
 */
export async function getStudentById(actor: AuthenticatedUser, studentId: bigint) {
  const student = await prisma.mahasiswa.findUnique({
    where: { id_mahasiswa: studentId },
    include: {
      user: { select: SAFE_USER_SELECT },
      enrollments: {
        orderBy: [
          { tahun_akademik: 'desc' },
          { semester: 'desc' },
          { id_mahasiswa_mata_kuliah: 'desc' },
        ],
        include: {
          mataKuliah: {
            select: {
              id_mata_kuliah: true,
              kode_mata_kuliah: true,
              nama_mata_kuliah: true,
              is_archived: true,
            },
          },
        },
      },
    },
  });

  if (!student) {
    throw new NotFoundError('Akun mahasiswa tidak ditemukan.');
  }

  assertPolicy(studentAccountPolicy.view(actor, student.id_user));
  return student;
}

/**
 * Memperbarui hanya `nama_lengkap` Mahasiswa (`REC-11`); `username` dan `npm` bersifat immutable.
 */
export async function updateStudentName(
  actor: AuthenticatedUser,
  studentId: bigint,
  rawInput: unknown
) {
  assertPolicy(studentAccountPolicy.update(actor));
  const input = validateWithZod(updateAccountNameSchema, rawInput);

  const existing = await prisma.mahasiswa.findUnique({
    where: { id_mahasiswa: studentId },
    select: { id_mahasiswa: true, id_user: true },
  });

  if (!existing) {
    throw new NotFoundError('Akun mahasiswa tidak ditemukan.');
  }

  return prisma.mahasiswa.update({
    where: { id_mahasiswa: studentId },
    data: {
      nama_lengkap: input.nama_lengkap,
      updated_at: new Date(),
      user: {
        update: {
          name: input.nama_lengkap,
        },
      },
    },
    include: {
      user: { select: SAFE_USER_SELECT },
    },
  });
}

/**
 * Mengaktifkan atau menonaktifkan akun Mahasiswa; pencabutan sesi dilakukan saat dinonaktifkan.
 */
export async function updateStudentStatus(
  actor: AuthenticatedUser,
  studentId: bigint,
  rawInput: unknown
) {
  assertPolicy(studentAccountPolicy.manage(actor));
  const input = validateWithZod(updateAccountStatusSchema, rawInput);

  const existing = await prisma.mahasiswa.findUnique({
    where: { id_mahasiswa: studentId },
    select: { id_mahasiswa: true, id_user: true },
  });

  if (!existing) {
    throw new NotFoundError('Akun mahasiswa tidak ditemukan.');
  }

  const now = new Date();
  await prisma.user.update({
    where: { id: existing.id_user },
    data: {
      is_active: input.is_active,
      updated_at: now,
    },
  });

  if (!input.is_active) {
    await revokeUserSessions(existing.id_user);
  }

  return prisma.mahasiswa.findUniqueOrThrow({
    where: { id_mahasiswa: studentId },
    include: {
      user: { select: SAFE_USER_SELECT },
    },
  });
}

/**
 * Mengarsipkan akun Mahasiswa secara transaksional, menonaktifkan login, dan mencabut seluruh sesi aktif.
 */
export async function archiveStudent(actor: AuthenticatedUser, studentId: bigint) {
  assertPolicy(studentAccountPolicy.archive(actor));

  const archived = await prisma.$transaction(async (tx) => {
    const existing = await tx.mahasiswa.findUnique({
      where: { id_mahasiswa: studentId },
      select: { id_mahasiswa: true, id_user: true, is_archived: true, tanggal_arsip: true },
    });

    if (!existing) {
      throw new NotFoundError('Akun mahasiswa tidak ditemukan.');
    }

    const now = new Date();
    if (!existing.is_archived) {
      await tx.mahasiswa.update({
        where: { id_mahasiswa: studentId },
        data: {
          is_archived: true,
          tanggal_arsip: now,
          updated_at: now,
        },
      });
    }

    await tx.user.update({
      where: { id: existing.id_user },
      data: {
        is_active: false,
        updated_at: now,
      },
    });

    return tx.mahasiswa.findUniqueOrThrow({
      where: { id_mahasiswa: studentId },
      include: {
        user: { select: SAFE_USER_SELECT },
      },
    });
  });

  await revokeUserSessions(archived.id_user);
  return archived;
}

/**
 * Memulihkan akun Mahasiswa dan mengaktifkan login kembali tanpa backfill progres tugas akademik (`T-ARCH-04`).
 */
export async function restoreStudent(actor: AuthenticatedUser, studentId: bigint) {
  assertPolicy(studentAccountPolicy.restore(actor));

  return prisma.$transaction(async (tx) => {
    const existing = await tx.mahasiswa.findUnique({
      where: { id_mahasiswa: studentId },
      select: { id_mahasiswa: true, id_user: true },
    });

    if (!existing) {
      throw new NotFoundError('Akun mahasiswa tidak ditemukan.');
    }

    const now = new Date();
    await tx.mahasiswa.update({
      where: { id_mahasiswa: studentId },
      data: {
        is_archived: false,
        tanggal_arsip: null,
        updated_at: now,
      },
    });

    await tx.user.update({
      where: { id: existing.id_user },
      data: {
        is_active: true,
        updated_at: now,
      },
    });

    return tx.mahasiswa.findUniqueOrThrow({
      where: { id_mahasiswa: studentId },
      include: {
        user: { select: SAFE_USER_SELECT },
      },
    });
  });
}

/**
 * Menerbitkan temporary password baru untuk Mahasiswa dan mengembalikan plaintext satu kali.
 */
export async function issueStudentTemporaryPassword(
  actor: AuthenticatedUser,
  studentId: bigint
) {
  assertPolicy(studentAccountPolicy.manage(actor));

  const student = await prisma.mahasiswa.findUnique({
    where: { id_mahasiswa: studentId },
    select: {
      id_mahasiswa: true,
      id_user: true,
      nama_lengkap: true,
      user: { select: { username: true } },
    },
  });

  if (!student) {
    throw new NotFoundError('Akun mahasiswa tidak ditemukan.');
  }

  const issued = await issueTemporaryPassword(actor, student.id_user);
  return {
    studentId: student.id_mahasiswa,
    userId: student.id_user,
    username: student.user.username,
    namaLengkap: student.nama_lengkap,
    ...issued,
  };
}

/**
 * Mengambil daftar akun Guru/Dosen terpaginasi dengan filter dan jumlah mata kuliah aktif.
 */
export async function listLecturers(actor: AuthenticatedUser, rawQuery: unknown) {
  assertPolicy(lecturerAccountPolicy.manage(actor));
  const query = validateWithZod(accountQuerySchema, rawQuery ?? {});

  const where: Prisma.GuruDosenWhereInput = {};
  if (query.archived === 'active') {
    where.is_archived = false;
  } else if (query.archived === 'archived') {
    where.is_archived = true;
  }

  if (query.active === 'active') {
    where.user = { is_active: true };
  } else if (query.active === 'inactive') {
    where.user = { is_active: false };
  }

  if (query.search) {
    where.OR = [
      { nama_lengkap: { contains: query.search } },
      { nip_guru: { contains: query.search } },
      { user: { username: { contains: query.search } } },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    prisma.guruDosen.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ is_archived: 'asc' }, { nama_lengkap: 'asc' }, { id_guru_dosen: 'asc' }],
      include: {
        user: { select: SAFE_USER_SELECT },
        mataKuliah: {
          where: { is_archived: false },
          select: { id_mata_kuliah: true },
        },
        _count: { select: { mataKuliah: true } },
      },
    }),
    prisma.guruDosen.count({ where }),
  ]);

  return {
    items: items.map(({ mataKuliah, ...lecturer }) => ({
      ...lecturer,
      activeCourseCount: mataKuliah.length,
    })),
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

/**
 * Membuat akun Guru/Dosen baru secara transaksional beserta temporary password 72 jam (`T-ACC-01`).
 */
export async function createLecturer(actor: AuthenticatedUser, rawInput: unknown) {
  assertPolicy(lecturerAccountPolicy.manage(actor));
  const input = validateWithZod(createLecturerSchema, rawInput);
  const normalizedUsername = input.username.toLowerCase();

  const [existingUsername, existingNip] = await Promise.all([
    prisma.user.findUnique({
      where: { username: normalizedUsername },
      select: { id: true },
    }),
    prisma.guruDosen.findUnique({
      where: { nip_guru: input.nip_guru },
      select: { id_guru_dosen: true },
    }),
  ]);

  const fieldErrors: Record<string, string[]> = {};
  if (existingUsername) {
    fieldErrors.username = ['Username sudah digunakan.'];
  }
  if (existingNip) {
    fieldErrors.nip_guru = ['NIP sudah terdaftar.'];
  }
  if (Object.keys(fieldErrors).length > 0) {
    throw new ValidationError('Data dosen sudah terdaftar.', fieldErrors);
  }

  const temporaryPassword = generateTemporaryPassword(12);
  const passwordHash = await hashPassword(temporaryPassword);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + TEMPORARY_PASSWORD_TTL_HOURS * 60 * 60 * 1000
  );

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        username: normalizedUsername,
        displayUsername: normalizedUsername,
        name: input.nama_lengkap,
        email: `${normalizedUsername}@users.internal`,
        emailVerified: false,
        password: passwordHash,
        role: 'guru_dosen',
        is_active: true,
        must_change_password: true,
        temporary_password_expires_at: expiresAt,
        created_at: now,
        updated_at: now,
      },
      select: SAFE_USER_SELECT,
    });

    await tx.authAccount.create({
      data: {
        userId: user.id,
        accountId: String(user.id),
        providerId: 'credential',
        password: passwordHash,
      },
    });

    const lecturer = await tx.guruDosen.create({
      data: {
        id_user: user.id,
        nip_guru: input.nip_guru,
        nama_lengkap: input.nama_lengkap,
        is_archived: false,
        created_at: now,
        updated_at: now,
      },
    });

    return { user, lecturer };
  });

  return {
    lecturer: {
      ...created.lecturer,
      user: created.user,
    },
    temporaryPassword,
    expiresAt,
  };
}

/**
 * Mengambil detail akun Guru/Dosen beserta daftar mata kuliah yang diampu.
 */
export async function getLecturerById(actor: AuthenticatedUser, lecturerId: bigint) {
  const lecturer = await prisma.guruDosen.findUnique({
    where: { id_guru_dosen: lecturerId },
    include: {
      user: { select: SAFE_USER_SELECT },
      mataKuliah: {
        orderBy: [{ is_archived: 'asc' }, { kode_mata_kuliah: 'asc' }],
        select: {
          id_mata_kuliah: true,
          kode_mata_kuliah: true,
          nama_mata_kuliah: true,
          is_archived: true,
          tanggal_arsip: true,
          row_version: true,
        },
      },
    },
  });

  if (!lecturer) {
    throw new NotFoundError('Akun guru/dosen tidak ditemukan.');
  }

  assertPolicy(lecturerAccountPolicy.view(actor, lecturer.id_user));
  return lecturer;
}

/**
 * Memperbarui hanya `nama_lengkap` Guru/Dosen (`REC-11`); `username` dan `nip_guru` bersifat immutable.
 */
export async function updateLecturerName(
  actor: AuthenticatedUser,
  lecturerId: bigint,
  rawInput: unknown
) {
  assertPolicy(lecturerAccountPolicy.update(actor));
  const input = validateWithZod(updateAccountNameSchema, rawInput);

  const existing = await prisma.guruDosen.findUnique({
    where: { id_guru_dosen: lecturerId },
    select: { id_guru_dosen: true },
  });

  if (!existing) {
    throw new NotFoundError('Akun guru/dosen tidak ditemukan.');
  }

  return prisma.guruDosen.update({
    where: { id_guru_dosen: lecturerId },
    data: {
      nama_lengkap: input.nama_lengkap,
      updated_at: new Date(),
      user: {
        update: {
          name: input.nama_lengkap,
        },
      },
    },
    include: {
      user: { select: SAFE_USER_SELECT },
    },
  });
}

/**
 * Mengarsipkan akun Guru/Dosen; ditolak `422` apabila masih mengampu mata kuliah non-arsip (`T-ARCH-05`).
 */
export async function archiveLecturer(actor: AuthenticatedUser, lecturerId: bigint) {
  assertPolicy(lecturerAccountPolicy.archive(actor));

  const archived = await prisma.$transaction(async (tx) => {
    const existing = await tx.guruDosen.findUnique({
      where: { id_guru_dosen: lecturerId },
      select: { id_guru_dosen: true, id_user: true, is_archived: true },
    });

    if (!existing) {
      throw new NotFoundError('Akun guru/dosen tidak ditemukan.');
    }

    const activeCourseCount = await tx.mataKuliah.count({
      where: {
        guru_dosen_id: lecturerId,
        is_archived: false,
      },
    });

    if (activeCourseCount > 0) {
      throw new ValidationError(
        'Dosen tidak dapat diarsipkan karena masih mengampu mata kuliah aktif.',
        {
          archive: [
            'Arsipkan atau alihkan seluruh mata kuliah aktif dosen ini terlebih dahulu.',
          ],
        }
      );
    }

    const now = new Date();
    if (!existing.is_archived) {
      await tx.guruDosen.update({
        where: { id_guru_dosen: lecturerId },
        data: {
          is_archived: true,
          tanggal_arsip: now,
          updated_at: now,
        },
      });
    }

    await tx.user.update({
      where: { id: existing.id_user },
      data: {
        is_active: false,
        updated_at: now,
      },
    });

    return tx.guruDosen.findUniqueOrThrow({
      where: { id_guru_dosen: lecturerId },
      include: {
        user: { select: SAFE_USER_SELECT },
      },
    });
  });

  await revokeUserSessions(archived.id_user);
  return archived;
}

/**
 * Memulihkan akun Guru/Dosen dari arsip dan mengaktifkan kembali status login (`T-ARCH-06`).
 */
export async function restoreLecturer(actor: AuthenticatedUser, lecturerId: bigint) {
  assertPolicy(lecturerAccountPolicy.restore(actor));

  return prisma.$transaction(async (tx) => {
    const existing = await tx.guruDosen.findUnique({
      where: { id_guru_dosen: lecturerId },
      select: { id_guru_dosen: true, id_user: true },
    });

    if (!existing) {
      throw new NotFoundError('Akun guru/dosen tidak ditemukan.');
    }

    const now = new Date();
    await tx.guruDosen.update({
      where: { id_guru_dosen: lecturerId },
      data: {
        is_archived: false,
        tanggal_arsip: null,
        updated_at: now,
      },
    });

    await tx.user.update({
      where: { id: existing.id_user },
      data: {
        is_active: true,
        updated_at: now,
      },
    });

    return tx.guruDosen.findUniqueOrThrow({
      where: { id_guru_dosen: lecturerId },
      include: {
        user: { select: SAFE_USER_SELECT },
      },
    });
  });
}

/**
 * Menerbitkan temporary password baru untuk Guru/Dosen (`REC-09`).
 */
export async function issueLecturerTemporaryPassword(
  actor: AuthenticatedUser,
  lecturerId: bigint
) {
  assertPolicy(lecturerAccountPolicy.manage(actor));

  const lecturer = await prisma.guruDosen.findUnique({
    where: { id_guru_dosen: lecturerId },
    select: {
      id_guru_dosen: true,
      id_user: true,
      nama_lengkap: true,
      user: { select: { username: true } },
    },
  });

  if (!lecturer) {
    throw new NotFoundError('Akun guru/dosen tidak ditemukan.');
  }

  const issued = await issueTemporaryPassword(actor, lecturer.id_user);
  return {
    lecturerId: lecturer.id_guru_dosen,
    userId: lecturer.id_user,
    username: lecturer.user.username,
    namaLengkap: lecturer.nama_lengkap,
    ...issued,
  };
}

