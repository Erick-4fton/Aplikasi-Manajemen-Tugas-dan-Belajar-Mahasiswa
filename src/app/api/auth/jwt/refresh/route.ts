import {
  createApiSuccessResponse,
  ForbiddenError,
  toApiErrorResponse,
  UnauthenticatedError,
  ValidationError,
  validateWithZod,
} from '@/lib/errors';
import {
  isRefreshTokenActive,
  issueJwtTokenPair,
  revokeRefreshToken,
  verifyJwtToken,
} from '@/lib/jwt';
import { isTemporaryPasswordExpired } from '@/lib/password';
import { prisma } from '@/lib/prisma';
import { parseBigIntId } from '@/lib/serializer';
import { jwtRefreshSchema } from '@/modules/auth/schemas';
import type { UserRole } from '@/modules/auth/types';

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

    const input = validateWithZod(jwtRefreshSchema, rawBody);
    const payload = verifyJwtToken(input.refreshToken, 'refresh');
    if (!payload) {
      throw new UnauthenticatedError('Refresh token tidak valid atau telah kedaluwarsa.');
    }

    const active = await isRefreshTokenActive(payload.jti, payload.sub);
    if (!active) {
      throw new UnauthenticatedError('Refresh token telah dicabut atau sudah digunakan.');
    }

    const userId = parseBigIntId(payload.sub);
    if (!userId) {
      throw new UnauthenticatedError('Identitas token tidak valid.');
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
        mahasiswa: { select: { is_archived: true } },
        guruDosen: { select: { is_archived: true } },
      },
    });

    if (
      !dbUser ||
      !dbUser.is_active ||
      dbUser.mahasiswa?.is_archived ||
      dbUser.guruDosen?.is_archived
    ) {
      await revokeRefreshToken(payload.jti);
      throw new ForbiddenError('Akun Anda tidak aktif atau telah diarsipkan.');
    }

    if (
      dbUser.must_change_password &&
      isTemporaryPasswordExpired(dbUser.temporary_password_expires_at)
    ) {
      await revokeRefreshToken(payload.jti);
      throw new ForbiddenError('Password sementara sudah kedaluwarsa.');
    }

    await revokeRefreshToken(payload.jti);

    const tokens = await issueJwtTokenPair({
      id: dbUser.id,
      username: dbUser.username,
      role: dbUser.role as UserRole,
    });

    return createApiSuccessResponse(tokens, { status: 200 });
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

