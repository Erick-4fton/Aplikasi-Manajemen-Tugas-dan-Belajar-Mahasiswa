import {
  allow,
  denyForbidden,
  denyNotFound,
  type PolicyDecision,
} from '@/modules/auth/policy';
import type { AuthenticatedUser } from '@/modules/auth/types';

function requireAdmin(actor: AuthenticatedUser, actionLabel: string): PolicyDecision {
  if (!actor.isActive || actor.role !== 'admin') {
    return denyForbidden(`Hanya Admin yang diizinkan untuk ${actionLabel}.`);
  }
  return allow();
}

export const studentAccountPolicy = {
  view(actor: AuthenticatedUser, targetUserId: bigint): PolicyDecision {
    if (!actor.isActive) {
      return denyForbidden('Akun tidak aktif.');
    }
    if (actor.role === 'admin' || actor.id === targetUserId) {
      return allow();
    }
    return denyNotFound();
  },
  manage(actor: AuthenticatedUser): PolicyDecision {
    return requireAdmin(actor, 'mengelola akun mahasiswa');
  },
  update(actor: AuthenticatedUser): PolicyDecision {
    return requireAdmin(actor, 'memperbarui akun mahasiswa');
  },
  archive(actor: AuthenticatedUser): PolicyDecision {
    return requireAdmin(actor, 'mengarsipkan akun mahasiswa');
  },
  restore(actor: AuthenticatedUser): PolicyDecision {
    return requireAdmin(actor, 'memulihkan akun mahasiswa');
  },
};

export const lecturerAccountPolicy = {
  view(actor: AuthenticatedUser, targetUserId: bigint): PolicyDecision {
    if (!actor.isActive) {
      return denyForbidden('Akun tidak aktif.');
    }
    if (actor.role === 'admin' || actor.id === targetUserId) {
      return allow();
    }
    return denyNotFound();
  },
  manage(actor: AuthenticatedUser): PolicyDecision {
    return requireAdmin(actor, 'mengelola akun dosen');
  },
  update(actor: AuthenticatedUser): PolicyDecision {
    return requireAdmin(actor, 'memperbarui akun dosen');
  },
  archive(actor: AuthenticatedUser): PolicyDecision {
    return requireAdmin(actor, 'mengarsipkan akun dosen');
  },
  restore(actor: AuthenticatedUser): PolicyDecision {
    return requireAdmin(actor, 'memulihkan akun dosen');
  },
};

