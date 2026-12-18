import { headers } from 'next/headers';
import { getAuth } from '@/lib/auth';
import { revokeUserSessions } from '@/lib/auth-prisma-bridge';
import {
  extractBearerToken,
  isAccessTokenRevoked,
  verifyJwtToken,
} from '@/lib/jwt';
import { isTemporaryPasswordExpired } from '@/lib/password';
import { prisma } from '@/lib/prisma';
import { parseBigIntId } from '@/lib/serializer';
import type { SessionContext, UserRole } from '@/modules/auth/types';

/**
 * Mengambil sesi terverifikasi dari server (mendukung `Authorization: Bearer <jwt>`
 * maupun cookie sesi Better Auth) serta menyinkronkan status aktif, arsip profil,
 * dan masa berlaku temporary password dari MySQL (`SRS-AUTH-013`).
 */
export async function getServerSession(headersInput?: Headers): Promise<SessionContext | null> {
  const requestHeaders = headersInput ?? (await headers());

  let userId: bigint | null = null;
  let sessionId = BigInt(0);
  let token = '';
  let expiresAt = new Date();
  let isJwtAuth = false;

  const bearerToken = extractBearerToken(requestHeaders);
  if (bearerToken) {
    const jwtPayload = verifyJwtToken(bearerToken, 'access');
    if (!jwtPayload) {
      return null;
    }
    if (await isAccessTokenRevoked(jwtPayload.jti)) {
      return null;
    }
    userId = parseBigIntId(jwtPayload.sub);
    token = jwtPayload.jti;
    expiresAt = new Date(jwtPayload.exp * 1000);
    isJwtAuth = true;
  } else {
    const sessionResult = await getAuth().api.getSession({
      headers: requestHeaders,
    });

    if (!sessionResult?.session || !sessionResult.user) {
      return null;
    }

    userId = parseBigIntId(sessionResult.user.id);
    sessionId = parseBigIntId(sessionResult.session.id) ?? BigInt(0);
    token = sessionResult.session.token;
    expiresAt =
      sessionResult.session.expiresAt instanceof Date
        ? sessionResult.session.expiresAt
        : new Date(sessionResult.session.expiresAt);
  }

  if (!userId) {
    return null;
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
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

  if (
    !dbUser ||
    !dbUser.is_active ||
    dbUser.mahasiswa?.is_archived ||
    dbUser.guruDosen?.is_archived ||
    (dbUser.must_change_password &&
      isTemporaryPasswordExpired(dbUser.temporary_password_expires_at))
  ) {
    if (!isJwtAuth) {
      await revokeUserSessions(userId);
    }
    return null;
  }

  const namaLengkap =
    dbUser.mahasiswa?.nama_lengkap ?? dbUser.guruDosen?.nama_lengkap ?? dbUser.username;

  return {
    sessionId,
    token,
    expiresAt,
    user: {
      id: dbUser.id,
      username: dbUser.username,
      role: dbUser.role as UserRole,
      isActive: dbUser.is_active,
      mustChangePassword: dbUser.must_change_password,
      temporaryPasswordExpiresAt: dbUser.temporary_password_expires_at,
      mahasiswaId: dbUser.mahasiswa?.id_mahasiswa ?? null,
      guruDosenId: dbUser.guruDosen?.id_guru_dosen ?? null,
      namaLengkap,
    },
  };
}

