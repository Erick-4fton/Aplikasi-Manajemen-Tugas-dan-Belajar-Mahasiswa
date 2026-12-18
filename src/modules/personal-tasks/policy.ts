import {
  allow,
  denyForbidden,
  denyNotFound,
  type PolicyDecision,
} from '@/modules/auth/policy';
import type { AuthenticatedUser } from '@/modules/auth/types';

export interface PersonalTaskPolicySubject {
  taskType: 'personal' | 'academic';
  mahasiswaPemilikId: bigint | null;
  isArchived: boolean;
}

export const personalTaskPolicy = {
  viewAny(actor: AuthenticatedUser): PolicyDecision {
    if (!actor.isActive || actor.role !== 'mahasiswa' || actor.mahasiswaId === null) {
      return denyForbidden('Hanya Mahasiswa yang dapat mengakses tugas personal.');
    }
    return allow();
  },

  create(actor: AuthenticatedUser): PolicyDecision {
    return this.viewAny(actor);
  },

  view(actor: AuthenticatedUser, task: PersonalTaskPolicySubject): PolicyDecision {
    if (!actor.isActive) {
      return denyForbidden('Akun tidak aktif.');
    }
    if (
      task.taskType !== 'personal' ||
      actor.role !== 'mahasiswa' ||
      actor.mahasiswaId === null ||
      task.mahasiswaPemilikId !== actor.mahasiswaId
    ) {
      return denyNotFound();
    }
    return allow();
  },

  update(actor: AuthenticatedUser, task: PersonalTaskPolicySubject): PolicyDecision {
    const viewDecision = this.view(actor, task);
    if (!viewDecision.allowed) {
      return viewDecision;
    }
    if (task.isArchived) {
      return denyForbidden('Tugas personal yang sudah diarsipkan tidak dapat diubah.');
    }
    return allow();
  },

  archive(actor: AuthenticatedUser, task: PersonalTaskPolicySubject): PolicyDecision {
    return this.view(actor, task);
  },
};

