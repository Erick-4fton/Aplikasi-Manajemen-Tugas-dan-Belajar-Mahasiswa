import { NextResponse } from 'next/server';
import {
  createApiSuccessResponse,
  toApiErrorResponse,
  ValidationError,
  validateWithZod,
} from '@/lib/errors';
import { issueJwtTokenPair } from '@/lib/jwt';
import { isTemporaryPasswordExpired, verifyPassword } from '@/lib/password';
import { prisma } from '@/lib/prisma';
import {
  buildLoginThrottleKey,
  checkLoginRateLimit,
  clearLoginRateLimit,
  extractClientIp,
  recordFailedLoginAttempt,
} from '@/lib/rate-limit';
import { loginSchema } from '@/modules/auth/schemas';
import { ROLE_HOME_PATHS, type UserRole } from '@/modules/auth/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new ValidationError('Payload JSON tidak valid.');
    }

    const input = validateWithZod(loginSchema, rawBody);
    const normalizedUsername = input.username.toLowerCase();
    const clientIp = extractClientIp(request);
    const throttleKey = buildLoginThrottleKey(normalizedUsername, clientIp);

    await checkLoginRateLimit(throttleKey, 5, 60);

    const dbUser = await prisma.user.findUnique({
      where: { username: normalizedUsername },
      select: {
        id: true,
        username: true,
        password: true,
        role: true,
        is_active: true,
        must_change_password: true,
        temporary_password_expires_at: true,
        mahasiswa: {
          select: {
            id_mahasiswa: true,
            nama_lengkap: true,
            is_archived: true,
          },
        },
        guruDosen: {
          select: {
            id_guru_dosen: true,
            nama_lengkap: true,
            is_archived: true,
          },
        },
      },
    });

    const passwordValid = dbUser
      ? await verifyPassword({ hash: dbUser.password, password: input.password })
      : false;

    if (!dbUser || !passwordValid) {
      await recordFailedLoginAttempt(throttleKey, 60);
      return NextResponse.json(
        {
          error: {
            code: 'UNAUTHENTICATED',
            message: 'Username atau password tidak sesuai.',
          },
        },
        { status: 401 }
      );
    }

    if (!dbUser.is_active || dbUser.mahasiswa?.is_archived || dbUser.guruDosen?.is_archived) {
      return NextResponse.json(
        {
          error: {
            code: 'FORBIDDEN',
            message: 'Akun Anda tidak aktif atau telah diarsipkan.',
          },
        },
        { status: 403 }
      );
    }

    if (
      dbUser.must_change_password &&
      isTemporaryPasswordExpired(dbUser.temporary_password_expires_at)
    ) {
      return NextResponse.json(
        {
          error: {
            code: 'FORBIDDEN',
            message:
              'Password sementara sudah kedaluwarsa. Hubungi Admin untuk menerbitkan ulang.',
          },
        },
        { status: 403 }
      );
    }

    await clearLoginRateLimit(throttleKey);

    const role = dbUser.role as UserRole;
    const tokens = await issueJwtTokenPair({
      id: dbUser.id,
      username: dbUser.username,
      role,
    });

    const namaLengkap =
      dbUser.mahasiswa?.nama_lengkap ?? dbUser.guruDosen?.nama_lengkap ?? dbUser.username;

    return createApiSuccessResponse(
      {
        ...tokens,
        user: {
          id: dbUser.id,
          username: dbUser.username,
          role,
          isActive: dbUser.is_active,
          mustChangePassword: dbUser.must_change_password,
          mahasiswaId: dbUser.mahasiswa?.id_mahasiswa ?? null,
          guruDosenId: dbUser.guruDosen?.id_guru_dosen ?? null,
          namaLengkap,
        },
        redirectTo: dbUser.must_change_password ? '/account/password' : ROLE_HOME_PATHS[role],
      },
      { status: 200 }
    );
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

