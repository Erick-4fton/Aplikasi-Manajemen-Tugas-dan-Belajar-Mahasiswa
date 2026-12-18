import {
  allow,
  denyForbidden,
  denyNotFound,
  type PolicyDecision,
} from '@/modules/auth/policy';
import type { AuthenticatedUser } from '@/modules/auth/types';

export interface AcademicTaskPolicySubject {
  taskType: 'personal' | 'academic';
  courseLecturerId: bigint | null;
  isArchived: boolean;
  studentHasProgress?: boolean;
}

export interface AcademicProgressPolicySubject {
  mahasiswaId: bigint;
  courseLecturerId: bigint;
  taskIsClosed: boolean;
  taskIsArchived: boolean;
}

export const academicTaskPolicy = {
  viewAnyAcademic(actor: AuthenticatedUser): PolicyDecision {
    if (!actor.isActive || actor.role !== 'guru_dosen' || actor.guruDosenId === null) {
      return denyForbidden('Hanya Guru/Dosen pengampu yang dapat mengelola tugas akademik.');
    }
    return allow();
  },

  createAcademic(actor: AuthenticatedUser, courseLecturerId: bigint): PolicyDecision {
    const roleCheck = this.viewAnyAcademic(actor);
    if (!roleCheck.allowed) {
      return roleCheck;
    }
    if (actor.guruDosenId !== courseLecturerId) {
      return denyForbidden('Anda tidak mengampu mata kuliah tersebut.');
    }
    return allow();
  },

  view(actor: AuthenticatedUser, task: AcademicTaskPolicySubject): PolicyDecision {
    if (!actor.isActive) {
      return denyForbidden('Akun tidak aktif.');
    }
    if (task.taskType !== 'academic') {
      return denyNotFound();
    }
    if (actor.role === 'admin') {
      return allow();
    }
    if (actor.role === 'guru_dosen') {
      return actor.guruDosenId !== null && actor.guruDosenId === task.courseLecturerId
        ? allow()
        : denyNotFound();
    }
    return task.studentHasProgress ? allow() : denyNotFound();
  },

  manageAcademic(actor: AuthenticatedUser, task: AcademicTaskPolicySubject): PolicyDecision {
    if (task.taskType !== 'academic') {
      return denyNotFound();
    }
    const roleCheck = this.viewAnyAcademic(actor);
    if (!roleCheck.allowed) {
      return roleCheck;
    }
    if (actor.guruDosenId !== task.courseLecturerId) {
      return denyNotFound();
    }
    if (task.isArchived) {
      return denyForbidden('Tugas akademik yang diarsipkan tidak dapat diubah.');
    }
    return allow();
  },

  monitor(actor: AuthenticatedUser): PolicyDecision {
    if (!actor.isActive || actor.role !== 'admin') {
      return denyForbidden('Hanya Admin yang dapat mengakses monitoring akademik.');
    }
    return allow();
  },
};

export const academicProgressPolicy = {
  view(actor: AuthenticatedUser, progress: AcademicProgressPolicySubject): PolicyDecision {
    if (!actor.isActive) {
      return denyForbidden('Akun tidak aktif.');
    }
    if (actor.role === 'admin') {
      return allow();
    }
    if (actor.role === 'guru_dosen') {
      return actor.guruDosenId === progress.courseLecturerId ? allow() : denyNotFound();
    }
    return actor.mahasiswaId === progress.mahasiswaId ? allow() : denyNotFound();
  },

  updateByStudent(
    actor: AuthenticatedUser,
    progress: AcademicProgressPolicySubject
  ): PolicyDecision {
    if (!actor.isActive || actor.role !== 'mahasiswa' || actor.mahasiswaId === null) {
      return denyForbidden('Hanya Mahasiswa pemilik progres yang dapat memperbarui statusnya.');
    }
    if (actor.mahasiswaId !== progress.mahasiswaId) {
      return denyNotFound();
    }
    if (progress.taskIsArchived) {
      return denyForbidden('Tugas akademik sudah diarsipkan dan terkunci.');
    }
    if (progress.taskIsClosed) {
      return denyForbidden('Tugas akademik sudah ditutup dan terkunci untuk mahasiswa.');
    }
    return allow();
  },

  correctByLecturer(
    actor: AuthenticatedUser,
    progress: AcademicProgressPolicySubject
  ): PolicyDecision {
    if (!actor.isActive || actor.role !== 'guru_dosen' || actor.guruDosenId === null) {
      return denyForbidden('Hanya Guru/Dosen pengampu yang dapat mengoreksi progres.');
    }
    if (actor.guruDosenId !== progress.courseLecturerId) {
      return denyNotFound();
    }
    if (progress.taskIsArchived) {
      return denyForbidden('Tugas akademik sudah diarsipkan dan terkunci.');
    }
    return allow();
  },
};

