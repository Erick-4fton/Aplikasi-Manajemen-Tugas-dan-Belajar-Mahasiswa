import {
  allow,
  denyForbidden,
  denyNotFound,
  type PolicyDecision,
} from '@/modules/auth/policy';
import type { AuthenticatedUser } from '@/modules/auth/types';

export interface EnrollmentPolicySubject {
  mahasiswaId: bigint;
  courseLecturerId: bigint;
}

export const enrollmentPolicy = {
  manage(actor: AuthenticatedUser): PolicyDecision {
    if (!actor.isActive || actor.role !== 'admin') {
      return denyForbidden('Hanya Admin yang dapat mengelola enrollment.');
    }
    return allow();
  },

  view(actor: AuthenticatedUser, enrollment: EnrollmentPolicySubject): PolicyDecision {
    if (!actor.isActive) {
      return denyForbidden('Akun tidak aktif.');
    }
    if (actor.role === 'admin') {
      return allow();
    }
    if (actor.role === 'mahasiswa') {
      return actor.mahasiswaId === enrollment.mahasiswaId ? allow() : denyNotFound();
    }
    return actor.guruDosenId === enrollment.courseLecturerId ? allow() : denyNotFound();
  },
};

