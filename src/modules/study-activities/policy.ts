import {
  allow,
  denyForbidden,
  denyNotFound,
  type PolicyDecision,
} from '@/modules/auth/policy';
import type { AuthenticatedUser } from '@/modules/auth/types';

export interface StudyActivityPolicySubject {
  mahasiswaId: bigint;
  isArchived: boolean;
}

export const studyActivityPolicy = {
  viewAny(actor: AuthenticatedUser): PolicyDecision {
    if (!actor.isActive || actor.role !== 'mahasiswa' || actor.mahasiswaId === null) {
      return denyForbidden('Hanya Mahasiswa yang dapat mengakses aktivitas belajar pribadi.');
    }
    return allow();
  },

  create(actor: AuthenticatedUser): PolicyDecision {
    return this.viewAny(actor);
  },

  view(actor: AuthenticatedUser, activity: StudyActivityPolicySubject): PolicyDecision {
    if (!actor.isActive) {
      return denyForbidden('Akun tidak aktif.');
    }
    if (
      actor.role !== 'mahasiswa' ||
      actor.mahasiswaId === null ||
      activity.mahasiswaId !== actor.mahasiswaId
    ) {
      return denyNotFound();
    }
    return allow();
  },

  update(actor: AuthenticatedUser, activity: StudyActivityPolicySubject): PolicyDecision {
    const viewDecision = this.view(actor, activity);
    if (!viewDecision.allowed) {
      return viewDecision;
    }
    if (activity.isArchived) {
      return denyForbidden('Aktivitas belajar yang sudah diarsipkan tidak dapat diubah.');
    }
    return allow();
  },

  archive(actor: AuthenticatedUser, activity: StudyActivityPolicySubject): PolicyDecision {
    return this.view(actor, activity);
  },
};

