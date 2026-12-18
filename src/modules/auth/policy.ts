import { AuthGuardError } from '@/modules/auth/guard';
import type { AuthenticatedUser } from '@/modules/auth/types';

export type PolicyDecision =
  | { allowed: true }
  | { allowed: false; status: 403 | 404; code: 'FORBIDDEN' | 'NOT_FOUND'; message: string };

export function allow(): PolicyDecision {
  return { allowed: true };
}

export function denyForbidden(message = 'Anda tidak memiliki akses untuk aksi ini.'): PolicyDecision {
  return {
    allowed: false,
    status: 403,
    code: 'FORBIDDEN',
    message,
  };
}

/**
 * Mengembalikan `404` untuk resource milik pengguna lain sesuai aturan non-disclosure `REC-12`.
 */
export function denyNotFound(message = 'Data tidak ditemukan.'): PolicyDecision {
  return {
    allowed: false,
    status: 404,
    code: 'NOT_FOUND',
    message,
  };
}

export function assertPolicy(decision: PolicyDecision): void {
  if (!decision.allowed) {
    throw new AuthGuardError(decision.status, decision.code, decision.message);
  }
}

/**
 * Kontrak dasar Policy Layer untuk akun pengguna (`SRS-AUTH-007` & `SRS-AUTH-015`).
 */
export const userAccountPolicy = {
  viewSelf(actor: AuthenticatedUser, targetUserId: bigint): PolicyDecision {
    if (!actor.isActive) {
      return denyForbidden('Akun tidak aktif.');
    }
    if (actor.id !== targetUserId) {
      return denyNotFound();
    }
    return allow();
  },

  updatePassword(actor: AuthenticatedUser, targetUserId: bigint): PolicyDecision {
    if (!actor.isActive) {
      return denyForbidden('Akun tidak aktif.');
    }
    if (actor.id !== targetUserId) {
      return denyNotFound();
    }
    return allow();
  },

  manageAccounts(actor: AuthenticatedUser): PolicyDecision {
    if (!actor.isActive || actor.role !== 'admin') {
      return denyForbidden('Hanya Admin yang dapat mengelola akun.');
    }
    return allow();
  },
};

