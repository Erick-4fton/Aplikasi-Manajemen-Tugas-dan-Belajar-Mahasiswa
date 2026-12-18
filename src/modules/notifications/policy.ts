import {
  allow,
  denyForbidden,
  denyNotFound,
  type PolicyDecision,
} from '@/modules/auth/policy';
import type { AuthenticatedUser } from '@/modules/auth/types';

export const notificationPolicy = {
  viewAny(actor: AuthenticatedUser): PolicyDecision {
    if (!actor.isActive) {
      return denyForbidden('Akun tidak aktif.');
    }
    return allow();
  },

  view(actor: AuthenticatedUser, targetUserId: bigint): PolicyDecision {
    if (!actor.isActive) {
      return denyForbidden('Akun tidak aktif.');
    }
    if (actor.id !== targetUserId) {
      return denyNotFound();
    }
    return allow();
  },

  markRead(actor: AuthenticatedUser, targetUserId: bigint): PolicyDecision {
    return this.view(actor, targetUserId);
  },

  markAllRead(actor: AuthenticatedUser): PolicyDecision {
    return this.viewAny(actor);
  },
};

