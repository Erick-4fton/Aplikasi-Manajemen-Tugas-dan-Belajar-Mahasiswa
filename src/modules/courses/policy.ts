import {
  allow,
  denyForbidden,
  denyNotFound,
  type PolicyDecision,
} from '@/modules/auth/policy';
import type { AuthenticatedUser } from '@/modules/auth/types';

export interface CoursePolicySubject {
  guruDosenId: bigint;
  isArchived: boolean;
  enrolledByActor?: boolean;
}

export const coursePolicy = {
  manage(actor: AuthenticatedUser): PolicyDecision {
    if (!actor.isActive || actor.role !== 'admin') {
      return denyForbidden('Hanya Admin yang dapat mengelola mata kuliah.');
    }
    return allow();
  },

  view(actor: AuthenticatedUser, course: CoursePolicySubject): PolicyDecision {
    if (!actor.isActive) {
      return denyForbidden('Akun tidak aktif.');
    }
    if (actor.role === 'admin') {
      return allow();
    }
    if (actor.role === 'guru_dosen') {
      return actor.guruDosenId === course.guruDosenId ? allow() : denyNotFound();
    }
    return course.enrolledByActor ? allow() : denyNotFound();
  },

  update(actor: AuthenticatedUser, course: CoursePolicySubject): PolicyDecision {
    if (!actor.isActive) {
      return denyForbidden('Akun tidak aktif.');
    }
    if (actor.role === 'admin') {
      return course.isArchived
        ? denyForbidden('Mata kuliah yang sudah diarsipkan tidak dapat diubah.')
        : allow();
    }
    if (actor.role === 'guru_dosen') {
      if (actor.guruDosenId !== course.guruDosenId) {
        return denyNotFound();
      }
      return course.isArchived
        ? denyForbidden('Mata kuliah yang sudah diarsipkan tidak dapat diubah.')
        : allow();
    }
    return denyForbidden('Mahasiswa tidak diizinkan mengubah mata kuliah.');
  },

  archive(actor: AuthenticatedUser): PolicyDecision {
    if (!actor.isActive || actor.role !== 'admin') {
      return denyForbidden('Hanya Admin yang dapat mengarsipkan mata kuliah.');
    }
    return allow();
  },
};

