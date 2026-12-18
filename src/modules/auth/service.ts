import { randomInt } from 'node:crypto';
import { revokeUserSessions } from '@/lib/auth-prisma-bridge';
import { NotFoundError, ValidationError, validateWithZod } from '@/lib/errors';
import { hashPassword, verifyPassword } from '@/lib/password';
import { prisma } from '@/lib/prisma';
import { assertPolicy, userAccountPolicy } from '@/modules/auth/policy';
import {
  createAdminCliSchema,
  registerSchema,
  updatePasswordSchema,
} from '@/modules/auth/schemas';
import type { AuthenticatedUser } from '@/modules/auth/types';

export const TEMPORARY_PASSWORD_TTL_HOURS = 72;
const TEMP_PASSWORD_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

export function generateTemporaryPassword(length = 12): string {
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += TEMP_PASSWORD_CHARSET[randomInt(0, TEMP_PASSWORD_CHARSET.length)];
  }
  return result;
}

/**
 * Mendaftarkan akun Mahasiswa baru secara transaksional (`SRS-AUTH-001` & `SRS-AUTH-012`).
 * Role tidak pernah diambil dari input dan selalu ditetapkan `mahasiswa`.
 */
export async function registerStudent(rawInput: unknown) {
  const input = validateWithZod(registerSchema, rawInput);
  const normalizedUsername = input.username.toLowerCase();

  const [existingUsername, existingNpm] = await Promise.all([
    prisma.user.findUnique({
      where: { username: normalizedUsername },
      select: { id: true },
    }),
    prisma.mahasiswa.findUnique({
      where: { npm: input.npm },
      select: { id_mahasiswa: true },
    }),
  ]);

  const fieldErrors: Record<string, string[]> = {};
  if (existingUsername) {
    fieldErrors.username = ['Username sudah digunakan.'];
  }
  if (existingNpm) {
    fieldErrors.npm = ['NPM sudah terdaftar.'];
  }
  if (Object.keys(fieldErrors).length > 0) {
    throw new ValidationError('Data registrasi sudah terdaftar.', fieldErrors);
  }

  const passwordHash = await hashPassword(input.password);
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        username: normalizedUsername,
        displayUsername: normalizedUsername,
        name: input.nama_lengkap,
        email: `${normalizedUsername}@users.internal`,
        emailVerified: false,
        password: passwordHash,
        role: 'mahasiswa',
        is_active: true,
        must_change_password: false,
        temporary_password_expires_at: null,
        created_at: now,
        updated_at: now,
      },
    });

    await tx.authAccount.create({
      data: {
        userId: user.id,
        accountId: String(user.id),
        providerId: 'credential',
        password: passwordHash,
      },
    });

    const mahasiswa = await tx.mahasiswa.create({
      data: {
        id_user: user.id,
        npm: input.npm,
        nama_lengkap: input.nama_lengkap,
        is_archived: false,
        created_at: now,
        updated_at: now,
      },
    });

    return {
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        isActive: user.is_active,
        mustChangePassword: user.must_change_password,
        mahasiswaId: mahasiswa.id_mahasiswa,
        npm: mahasiswa.npm,
        namaLengkap: mahasiswa.nama_lengkap,
      },
    };
  });
}

/**
 * Mengambil profil akun lengkap milik pengguna terautentikasi.
 */
export async function getAccountProfile(actor: AuthenticatedUser) {
  assertPolicy(userAccountPolicy.viewSelf(actor, actor.id));

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    select: {
      id: true,
      username: true,
      role: true,
      is_active: true,
      must_change_password: true,
      temporary_password_expires_at: true,
      created_at: true,
      mahasiswa: {
        select: {
          id_mahasiswa: true,
          npm: true,
          nama_lengkap: true,
          is_archived: true,
        },
      },
      guruDosen: {
        select: {
          id_guru_dosen: true,
          nip_guru: true,
          nama_lengkap: true,
          is_archived: true,
        },
      },
    },
  });

  if (!user) {
    throw new NotFoundError('Akun tidak ditemukan.');
  }

  return user;
}

/**
 * Memperbarui password sendiri dan menghapus flag rotasi temporary password (`SRS-AUTH-014`).
 */
export async function updateOwnPassword(actor: AuthenticatedUser, rawInput: unknown) {
  assertPolicy(userAccountPolicy.updatePassword(actor, actor.id));
  const input = validateWithZod(updatePasswordSchema, rawInput);

  const dbUser = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { id: true, password: true },
  });

  if (!dbUser) {
    throw new NotFoundError('Akun tidak ditemukan.');
  }

  const currentValid = await verifyPassword({
    hash: dbUser.password,
    password: input.current_password,
  });

  if (!currentValid) {
    throw new ValidationError('Password saat ini tidak sesuai.', {
      current_password: ['Password saat ini tidak sesuai.'],
    });
  }

  const nextHash = await hashPassword(input.password);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: actor.id },
      data: {
        password: nextHash,
        must_change_password: false,
        temporary_password_expires_at: null,
        updated_at: new Date(),
      },
    });

    await tx.authAccount.upsert({
      where: {
        providerId_accountId: {
          providerId: 'credential',
          accountId: String(actor.id),
        },
      },
      update: { password: nextHash },
      create: {
        userId: actor.id,
        accountId: String(actor.id),
        providerId: 'credential',
        password: nextHash,
      },
    });
  });

  return { updated: true, mustChangePassword: false };
}

/**
 * Menerbitkan temporary password baru oleh Admin (TTL 72 jam + wajib ganti saat login pertama).
 * Nilai plaintext hanya dikembalikan satu kali (`T-AUTH-07`).
 */
export async function issueTemporaryPassword(
  actor: AuthenticatedUser,
  targetUserId: bigint
): Promise<{ temporaryPassword: string; expiresAt: Date }> {
  assertPolicy(userAccountPolicy.manageAccounts(actor));

  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });

  if (!targetUser) {
    throw new NotFoundError('Akun pengguna tidak ditemukan.');
  }

  const temporaryPassword = generateTemporaryPassword(12);
  const hash = await hashPassword(temporaryPassword);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + TEMPORARY_PASSWORD_TTL_HOURS * 60 * 60 * 1000
  );

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: targetUserId },
      data: {
        password: hash,
        must_change_password: true,
        temporary_password_expires_at: expiresAt,
        updated_at: now,
      },
    });

    await tx.authAccount.upsert({
      where: {
        providerId_accountId: {
          providerId: 'credential',
          accountId: String(targetUserId),
        },
      },
      update: { password: hash },
      create: {
        userId: targetUserId,
        accountId: String(targetUserId),
        providerId: 'credential',
        password: hash,
      },
    });
  });

  await revokeUserSessions(targetUserId);

  return { temporaryPassword, expiresAt };
}

/**
 * Membuat akun Admin melalui CLI terproteksi saat provisioning/deployment.
 */
export async function createAdminAccount(rawInput: unknown) {
  const input = validateWithZod(createAdminCliSchema, rawInput);
  const normalizedUsername = input.username.toLowerCase();

  const existing = await prisma.user.findUnique({
    where: { username: normalizedUsername },
    select: { id: true },
  });

  if (existing) {
    throw new ValidationError('Username admin sudah digunakan.', {
      username: ['Username admin sudah digunakan.'],
    });
  }

  const passwordHash = await hashPassword(input.password);
  const now = new Date();

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        username: normalizedUsername,
        displayUsername: normalizedUsername,
        name: normalizedUsername,
        email: `${normalizedUsername}@users.internal`,
        emailVerified: false,
        password: passwordHash,
        role: 'admin',
        is_active: true,
        must_change_password: false,
        temporary_password_expires_at: null,
        created_at: now,
        updated_at: now,
      },
      select: {
        id: true,
        username: true,
        role: true,
        is_active: true,
        created_at: true,
      },
    });

    await tx.authAccount.create({
      data: {
        userId: created.id,
        accountId: String(created.id),
        providerId: 'credential',
        password: passwordHash,
      },
    });

    return created;
  });

  return user;
}

