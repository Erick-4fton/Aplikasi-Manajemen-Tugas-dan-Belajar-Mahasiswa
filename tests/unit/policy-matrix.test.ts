import { describe, expect, it } from 'vitest';
import {
  academicProgressPolicy,
  academicTaskPolicy,
} from '@/modules/academic-tasks/policy';
import { lecturerAccountPolicy, studentAccountPolicy } from '@/modules/accounts/policy';
import { AuthGuardError } from '@/modules/auth/guard';
import { assertPolicy, userAccountPolicy } from '@/modules/auth/policy';
import { coursePolicy } from '@/modules/courses/policy';
import { enrollmentPolicy } from '@/modules/enrollments/policy';
import { notificationPolicy } from '@/modules/notifications/policy';
import { personalTaskPolicy } from '@/modules/personal-tasks/policy';
import { studyActivityPolicy } from '@/modules/study-activities/policy';
import { buildTestUser } from '../helpers/factories';

describe('Phase 3 Full Domain Policy Matrix', () => {
  const mhs1 = buildTestUser({ id: BigInt(10), role: 'mahasiswa', mahasiswaId: BigInt(1) });
  const mhs2 = buildTestUser({ id: BigInt(11), role: 'mahasiswa', mahasiswaId: BigInt(2) });
  const dosen1 = buildTestUser({ id: BigInt(20), role: 'guru_dosen', guruDosenId: BigInt(1) });
  const dosen2 = buildTestUser({ id: BigInt(21), role: 'guru_dosen', guruDosenId: BigInt(2) });
  const admin = buildTestUser({ id: BigInt(30), role: 'admin' });

  it('enforces self-only access on user accounts and Admin-only management', () => {
    expect(userAccountPolicy.viewSelf(mhs1, BigInt(10)).allowed).toBe(true);
    expect(userAccountPolicy.viewSelf(mhs1, BigInt(11))).toMatchObject({
      allowed: false,
      status: 404,
    });
    expect(studentAccountPolicy.view(admin, BigInt(10)).allowed).toBe(true);
    expect(studentAccountPolicy.view(mhs1, BigInt(11))).toMatchObject({
      allowed: false,
      status: 404,
    });
    expect(lecturerAccountPolicy.archive(dosen1)).toMatchObject({
      allowed: false,
      status: 403,
    });
    expect(lecturerAccountPolicy.archive(admin).allowed).toBe(true);
  });

  it('enforces T-TASK-02 and privacy isolation on personal tasks (404 cross-user & non-student)', () => {
    const task = {
      taskType: 'personal' as const,
      mahasiswaPemilikId: BigInt(1),
      isArchived: false,
    };
    expect(personalTaskPolicy.view(mhs1, task).allowed).toBe(true);
    expect(personalTaskPolicy.view(mhs2, task)).toMatchObject({ allowed: false, status: 404 });
    expect(personalTaskPolicy.view(dosen1, task)).toMatchObject({ allowed: false, status: 404 });
    expect(personalTaskPolicy.view(admin, task)).toMatchObject({ allowed: false, status: 404 });

    expect(
      personalTaskPolicy.update(mhs1, { ...task, isArchived: true })
    ).toMatchObject({ allowed: false, status: 403 });
  });

  it('enforces T-STUDY-03 and T-STUDY-04 privacy isolation on study activities', () => {
    const activity = { mahasiswaId: BigInt(1), isArchived: false };
    expect(studyActivityPolicy.view(mhs1, activity).allowed).toBe(true);
    expect(studyActivityPolicy.view(mhs2, activity)).toMatchObject({
      allowed: false,
      status: 404,
    });
    expect(studyActivityPolicy.view(dosen1, activity)).toMatchObject({
      allowed: false,
      status: 404,
    });
    expect(studyActivityPolicy.view(admin, activity)).toMatchObject({
      allowed: false,
      status: 404,
    });
    expect(studyActivityPolicy.viewAny(admin)).toMatchObject({
      allowed: false,
      status: 403,
    });
  });

  it('enforces course and enrollment access rules', () => {
    const course = { guruDosenId: BigInt(1), isArchived: false, enrolledByActor: true };
    expect(coursePolicy.view(mhs1, course).allowed).toBe(true);
    expect(coursePolicy.view(mhs2, { ...course, enrolledByActor: false })).toMatchObject({
      allowed: false,
      status: 404,
    });
    expect(coursePolicy.update(dosen1, course).allowed).toBe(true);
    expect(coursePolicy.update(dosen2, course)).toMatchObject({ allowed: false, status: 404 });
    expect(coursePolicy.update(mhs1, course)).toMatchObject({ allowed: false, status: 403 });

    const enrollment = { mahasiswaId: BigInt(1), courseLecturerId: BigInt(1) };
    expect(enrollmentPolicy.view(admin, enrollment).allowed).toBe(true);
    expect(enrollmentPolicy.view(mhs1, enrollment).allowed).toBe(true);
    expect(enrollmentPolicy.view(mhs2, enrollment)).toMatchObject({
      allowed: false,
      status: 404,
    });
    expect(enrollmentPolicy.view(dosen2, enrollment)).toMatchObject({
      allowed: false,
      status: 404,
    });
    expect(enrollmentPolicy.manage(dosen1)).toMatchObject({ allowed: false, status: 403 });
  });

  it('enforces T-ACAD-02, T-ACAD-10, T-ACAD-12, T-ACAD-13, T-ACAD-14, T-ACAD-15', () => {
    const academicTask = {
      taskType: 'academic' as const,
      courseLecturerId: BigInt(1),
      isArchived: false,
      studentHasProgress: true,
    };

    expect(academicTaskPolicy.createAcademic(dosen2, BigInt(1))).toMatchObject({
      allowed: false,
      status: 403,
    });
    expect(academicTaskPolicy.manageAcademic(dosen1, academicTask).allowed).toBe(true);
    expect(academicTaskPolicy.manageAcademic(dosen2, academicTask)).toMatchObject({
      allowed: false,
      status: 404,
    });
    expect(academicTaskPolicy.monitor(admin).allowed).toBe(true);
    expect(academicTaskPolicy.monitor(dosen1)).toMatchObject({ allowed: false, status: 403 });

    const openProgress = {
      mahasiswaId: BigInt(1),
      courseLecturerId: BigInt(1),
      taskIsClosed: false,
      taskIsArchived: false,
    };
    const closedProgress = { ...openProgress, taskIsClosed: true };
    const archivedProgress = { ...openProgress, taskIsArchived: true };

    expect(academicProgressPolicy.updateByStudent(mhs1, openProgress).allowed).toBe(true);
    expect(academicProgressPolicy.updateByStudent(mhs2, openProgress)).toMatchObject({
      allowed: false,
      status: 404,
    });
    expect(academicProgressPolicy.updateByStudent(admin, openProgress)).toMatchObject({
      allowed: false,
      status: 403,
    });
    expect(academicProgressPolicy.updateByStudent(mhs1, closedProgress)).toMatchObject({
      allowed: false,
      status: 403,
    });
    expect(academicProgressPolicy.correctByLecturer(dosen1, closedProgress).allowed).toBe(true);
    expect(academicProgressPolicy.updateByStudent(mhs1, archivedProgress)).toMatchObject({
      allowed: false,
      status: 403,
    });
    expect(academicProgressPolicy.correctByLecturer(dosen1, archivedProgress)).toMatchObject({
      allowed: false,
      status: 403,
    });
  });

  it('enforces T-NOTIF-02 notification ownership isolation', () => {
    expect(notificationPolicy.markRead(mhs1, BigInt(10)).allowed).toBe(true);
    expect(() => assertPolicy(notificationPolicy.markRead(admin, BigInt(10)))).toThrow(
      AuthGuardError
    );
    expect(notificationPolicy.markRead(admin, BigInt(10))).toMatchObject({
      allowed: false,
      status: 404,
    });
  });
});

