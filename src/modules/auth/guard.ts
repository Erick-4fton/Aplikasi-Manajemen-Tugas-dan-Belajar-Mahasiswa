import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/session';
import type { SessionContext, UserRole } from '@/modules/auth/types';

export type AuthGuardErrorCode =
  | 'UNAUTHENTICATED'
  | 'ACCOUNT_INACTIVE'
  | 'PASSWORD_ROTATION_REQUIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND';

export class AuthGuardError extends Error {
  readonly status: 401 | 403 | 404;
  readonly code: AuthGuardErrorCode;

  constructor(status: 401 | 403 | 404, code: AuthGuardErrorCode, message: string) {
    super(message);
    this.name = 'AuthGuardError';
    this.status = status;
    this.code = code;
  }
}

export interface RequireAuthOptions {
  headers?: Headers;
  allowPasswordRotationPending?: boolean;
}

/**
 * Memastikan request memiliki sesi server yang valid, akun aktif,
 * dan (kecuali dikecualikan) tidak tertahan rotasi password sementara (`PRD-TBD-016`).
 */
export async function requireAuth(options: RequireAuthOptions = {}): Promise<SessionContext> {
  const session = await getServerSession(options.headers);
  if (!session) {
    throw new AuthGuardError(
      401,
      'UNAUTHENTICATED',
      'Sesi tidak valid atau telah berakhir.'
    );
  }

  if (!session.user.isActive) {
    throw new AuthGuardError(403, 'ACCOUNT_INACTIVE', 'Akun Anda tidak aktif.');
  }

  if (session.user.mustChangePassword && !options.allowPasswordRotationPending) {
    throw new AuthGuardError(
      403,
      'PASSWORD_ROTATION_REQUIRED',
      'Password sementara wajib diganti terlebih dahulu.'
    );
  }

  return session;
}

/**
 * Memastikan pengguna terautentikasi dan memiliki salah satu role yang diizinkan (`403` jika ditolak).
 */
export async function requireRole(
  allowedRoles: readonly UserRole[],
  options: RequireAuthOptions = {}
): Promise<SessionContext> {
  const session = await requireAuth(options);
  if (!allowedRoles.includes(session.user.role)) {
    throw new AuthGuardError(
      403,
      'FORBIDDEN',
      'Anda tidak memiliki izin mengakses resource ini.'
    );
  }
  return session;
}

/**
 * Mengonversi AuthGuardError menjadi respons JSON standar sesuai `08_API_SPECIFICATION.md`.
 */
export function toAuthErrorResponse(error: unknown): NextResponse | null {
  if (!(error instanceof AuthGuardError)) {
    return null;
  }

  return NextResponse.json(
    {
      error: {
        code: error.code,
        message: error.message,
      },
    },
    { status: error.status }
  );
}

