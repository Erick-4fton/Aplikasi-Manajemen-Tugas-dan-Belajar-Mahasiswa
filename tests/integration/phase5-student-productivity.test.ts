import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConflictError, ValidationError } from '@/lib/errors';
import { hashPassword } from '@/lib/password';
import { prisma } from '@/lib/prisma';
import { disconnectRedis } from '@/lib/redis';
import { createLecturer } from '@/modules/accounts/service';
import { AuthGuardError } from '@/modules/auth/guard';
import type { AuthenticatedUser } from '@/modules/auth/types';
import { createCourse } from '@/modules/courses/service';
import { enrollStudent } from '@/modules/enrollments/service';
import {
  archivePersonalTask,
  createPersonalTask,
  getPersonalTaskById,
  listPersonalTaskHistory,
  listStudentTasks,
  updatePersonalTask,
} from '@/modules/personal-tasks/service';
import {
  archiveStudyActivity,
  createStudyActivity,
  getStudyActivityById,
  listStudyActivities,
  listStudyActivityHistory,
  updateStudyActivity,
} from '@/modules/study-activities/service';

describe('Phase 5 Personal Tasks & Study Activities Integration (T-TASK-01..05, T-STUDY-01..04)', () => {
  const prefix = `__test_p5_${Date.now()}`;
  const adminActor: AuthenticatedUser = {
    id: BigInt(3),
    username: 'admin',
    role: 'admin',
    isActive: true,
    mustChangePassword: false,
    temporaryPasswordExpiresAt: null,
    mahasiswaId: null,
    guruDosenId: null,
    namaLengkap: 'Administrator',
  };

  const cleanupTestData = async () => {
    const testUsers = await prisma.user.findMany({
      where: { username: { startsWith: '__test_p5_' } },
      select: { id: true },
    });
    const testUserIds = testUsers.map((u) => u.id);

    const testStudents = await prisma.mahasiswa.findMany({
      where: { npm: { startsWith: 'T97' } },
      select: { id_mahasiswa: true },
    });
    const testStudentIds = testStudents.map((s) => s.id_mahasiswa);

    const testCourses = await prisma.mataKuliah.findMany({
      where: { kode_mata_kuliah: { startsWith: 'MK97' } },
      select: { id_mata_kuliah: true },
    });
    const testCourseIds = testCourses.map((c) => c.id_mata_kuliah);

    if (testUserIds.length > 0) {
      await prisma.notifikasi.deleteMany({
        where: { id_user: { in: testUserIds } },
      });
    }

    if (testStudentIds.length > 0 || testCourseIds.length > 0) {
      const testTasks = await prisma.tugas.findMany({
        where: {
          OR: [
            ...(testStudentIds.length > 0
              ? [{ id_mahasiswa_pemilik: { in: testStudentIds } }]
              : []),
            ...(testCourseIds.length > 0
              ? [{ id_mata_kuliah: { in: testCourseIds } }]
              : []),
            ...(testUserIds.length > 0 ? [{ id_user: { in: testUserIds } }] : []),
          ],
        },
        select: { id_tugas: true },
      });
      const testTaskIds = testTasks.map((t) => t.id_tugas);

      if (testTaskIds.length > 0 || testStudentIds.length > 0) {
        await prisma.progresTugasAkademik.deleteMany({
          where: {
            OR: [
              ...(testTaskIds.length > 0 ? [{ id_tugas: { in: testTaskIds } }] : []),
              ...(testStudentIds.length > 0
                ? [{ id_mahasiswa: { in: testStudentIds } }]
                : []),
            ],
          },
        });
      }

      if (testTaskIds.length > 0) {
        await prisma.tugas.deleteMany({
          where: { id_tugas: { in: testTaskIds } },
        });
      }

      if (testStudentIds.length > 0) {
        await prisma.aktivitasBelajar.deleteMany({
          where: { id_mahasiswa: { in: testStudentIds } },
        });
      }

      await prisma.enrollment.deleteMany({
        where: {
          OR: [
            ...(testCourseIds.length > 0
              ? [{ id_mata_kuliah: { in: testCourseIds } }]
              : []),
            ...(testStudentIds.length > 0
              ? [{ id_mahasiswa: { in: testStudentIds } }]
              : []),
          ],
        },
      });
    }

    if (testCourseIds.length > 0) {
      await prisma.mataKuliah.deleteMany({
        where: { id_mata_kuliah: { in: testCourseIds } },
      });
    }

    await prisma.mahasiswa.deleteMany({
      where: { npm: { startsWith: 'T97' } },
    });

    await prisma.guruDosen.deleteMany({
      where: { nip_guru: { startsWith: 'N97' } },
    });

    await prisma.user.deleteMany({
      where: { username: { startsWith: '__test_p5_' } },
    });
  };

  async function createTestStudent(suffix: string): Promise<AuthenticatedUser> {
    const username = `${prefix}_mhs_${suffix}`;
    const npm = `T97${suffix}${String(Date.now()).slice(-6)}`.slice(0, 20);
    const passwordHash = await hashPassword('Password123!');
    const now = new Date();

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username,
          password: passwordHash,
          role: 'mahasiswa',
          is_active: true,
          must_change_password: false,
          created_at: now,
          updated_at: now,
        },
      });
      const mahasiswa = await tx.mahasiswa.create({
        data: {
          id_user: user.id,
          npm,
          nama_lengkap: `Mahasiswa P5 ${suffix}`,
          is_archived: false,
          created_at: now,
          updated_at: now,
        },
      });
      return { user, mahasiswa };
    });

    return {
      id: created.user.id,
      username: created.user.username,
      role: 'mahasiswa',
      isActive: true,
      mustChangePassword: false,
      temporaryPasswordExpiresAt: null,
      mahasiswaId: created.mahasiswa.id_mahasiswa,
      guruDosenId: null,
      namaLengkap: created.mahasiswa.nama_lengkap,
    };
  }

  beforeAll(async () => {
    await cleanupTestData();
  });

  afterAll(async () => {
    await cleanupTestData();
    await disconnectRedis();
    await prisma.$disconnect();
  });

  it('T-TASK-01..05: manages personal tasks with optional course, default priority/status, privacy isolation (404/403), row_version 409, and history', async () => {
    const studentA = await createTestStudent('t1');
    const studentB = await createTestStudent('t2');

    const lecturerRes = await createLecturer(adminActor, {
      nama_lengkap: 'Dosen Uji P5',
      nip_guru: `N97A${String(Date.now()).slice(-8)}`,
      username: `${prefix}_dsn_t`,
    });
    const lecturerActor: AuthenticatedUser = {
      id: lecturerRes.lecturer.id_user,
      username: lecturerRes.lecturer.user.username,
      role: 'guru_dosen',
      isActive: true,
      mustChangePassword: false,
      temporaryPasswordExpiresAt: null,
      mahasiswaId: null,
      guruDosenId: lecturerRes.lecturer.id_guru_dosen,
      namaLengkap: lecturerRes.lecturer.nama_lengkap,
    };

    const course = await createCourse(adminActor, {
      kode_mata_kuliah: `MK97A${String(Date.now()).slice(-5)}`,
      nama_mata_kuliah: 'Sistem Terdistribusi',
      guru_dosen_id: lecturerRes.lecturer.id_guru_dosen,
    });
    await enrollStudent(adminActor, {
      id_mahasiswa: studentA.mahasiswaId!,
      id_mata_kuliah: course.id_mata_kuliah,
      tahun_akademik: '2025/2026',
      semester: 'Ganjil',
    });

    // T-TASK-01 & T-TASK-03: Personal task without course uses default Sedang + Belum Dikerjakan
    const taskNoCourse = await createPersonalTask(studentA, {
      judul_tugas: 'Tugas Mandiri Tanpa MK',
      deadline: '2026-12-20T17:00:00+07:00',
      id_mata_kuliah: null,
    });
    expect(taskNoCourse.task_type).toBe('personal');
    expect(taskNoCourse.id_mata_kuliah).toBeNull();
    expect(taskNoCourse.prioritas.nama_prioritas).toBe('Sedang');
    expect(taskNoCourse.statusTugas?.nama_status).toBe('Belum Dikerjakan');
    expect(taskNoCourse.row_version).toBe(1);

    // Personal task with course
    const taskWithCourse = await createPersonalTask(studentA, {
      judul_tugas: 'Ringkasan Raft Consensus',
      deskripsi: 'Bab 5-7',
      deadline: '2026-12-21T20:00:00+07:00',
      id_mata_kuliah: course.id_mata_kuliah,
    });
    expect(taskWithCourse.id_mata_kuliah).toBe(course.id_mata_kuliah);

    // T-TASK-04: Invalid priority or status fails with 422 ValidationError
    await expect(
      createPersonalTask(studentA, {
        judul_tugas: 'Prioritas Palsu',
        deadline: '2026-12-21T20:00:00+07:00',
        id_prioritas: '999999',
      })
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      createPersonalTask(studentA, {
        judul_tugas: 'Status Palsu',
        deadline: '2026-12-21T20:00:00+07:00',
        id_status: '999999',
      })
    ).rejects.toBeInstanceOf(ValidationError);

    // T-TASK-02 & REC-12: Other student, Lecturer, and Admin receive 404 on detail/update/archive
    await expect(
      getPersonalTaskById(studentB, taskNoCourse.id_tugas)
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });
    await expect(
      getPersonalTaskById(lecturerActor, taskNoCourse.id_tugas)
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });
    await expect(
      getPersonalTaskById(adminActor, taskNoCourse.id_tugas)
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });

    // Lecturer and Admin receive 403 Forbidden on list/create personal tasks
    await expect(listStudentTasks(lecturerActor, {})).rejects.toBeInstanceOf(
      AuthGuardError
    );
    await expect(listStudentTasks(adminActor, {})).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });

    // Update + optimistic lock 409
    const doneStatus = await prisma.statusTugas.findUniqueOrThrow({
      where: { nama_status: 'Selesai' },
    });
    const updatedTask = await updatePersonalTask(studentA, taskWithCourse.id_tugas, {
      judul_tugas: 'Ringkasan Raft Consensus (Selesai)',
      deadline: '2026-12-21T20:00:00+07:00',
      id_status: doneStatus.id_status,
      id_mata_kuliah: course.id_mata_kuliah,
      row_version: 1,
    });
    expect(updatedTask.row_version).toBe(2);

    await expect(
      updatePersonalTask(studentA, taskWithCourse.id_tugas, {
        judul_tugas: 'Stale Write',
        deadline: '2026-12-21T20:00:00+07:00',
        row_version: 1,
      })
    ).rejects.toBeInstanceOf(ConflictError);

    // Archive taskNoCourse & verify locked against edits
    const archivedTask = await archivePersonalTask(studentA, taskNoCourse.id_tugas);
    expect(archivedTask.is_archived).toBe(true);
    expect(archivedTask.tanggal_arsip).not.toBeNull();

    await expect(
      updatePersonalTask(studentA, taskNoCourse.id_tugas, {
        judul_tugas: 'Edit Setelah Arsip',
        deadline: '2026-12-20T17:00:00+07:00',
        row_version: archivedTask.row_version,
      })
    ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });

    // T-TASK-05: Completed and archived tasks appear in history
    const history = await listPersonalTaskHistory(studentA, {});
    const historyIds = history.items.map((item) => item.id_tugas);
    expect(historyIds).toContain(taskNoCourse.id_tugas);
    expect(historyIds).toContain(taskWithCourse.id_tugas);
  });

  it('T-STUDY-01..04: enforces durasi_menit > 0, full privacy isolation from Lecturer/Admin/other students, row_version 409, and history', async () => {
    const studentA = await createTestStudent('s1');
    const studentB = await createTestStudent('s2');

    const lecturerRes = await createLecturer(adminActor, {
      nama_lengkap: 'Dosen Uji Study P5',
      nip_guru: `N97B${String(Date.now()).slice(-8)}`,
      username: `${prefix}_dsn_s`,
    });
    const lecturerActor: AuthenticatedUser = {
      id: lecturerRes.lecturer.id_user,
      username: lecturerRes.lecturer.user.username,
      role: 'guru_dosen',
      isActive: true,
      mustChangePassword: false,
      temporaryPasswordExpiresAt: null,
      mahasiswaId: null,
      guruDosenId: lecturerRes.lecturer.id_guru_dosen,
      namaLengkap: lecturerRes.lecturer.nama_lengkap,
    };

    // T-STUDY-02: Zero or negative duration rejected (422)
    await expect(
      createStudyActivity(studentA, {
        judul_aktivitas: 'Durasi Nol',
        waktu_mulai: '2026-12-06T08:00:00+07:00',
        durasi_menit: 0,
      })
    ).rejects.toBeInstanceOf(ValidationError);

    // T-STUDY-01: Positive duration accepted with default status Direncanakan
    const activity = await createStudyActivity(studentA, {
      judul_aktivitas: 'Belajar Prisma 7',
      materi_belajar: 'Transactions & Optimistic Locking',
      waktu_mulai: '2026-12-06T08:00:00+07:00',
      durasi_menit: 90,
      id_mata_kuliah: null,
    });
    expect(activity.durasi_menit).toBe(90);
    expect(activity.statusBelajar.nama_status).toBe('Direncanakan');
    expect(activity.row_version).toBe(1);

    // T-STUDY-03 & T-STUDY-04: Lecturer, Admin, and foreign student cannot view/edit/archive
    await expect(
      getStudyActivityById(studentB, activity.id_aktivitas)
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });
    await expect(
      getStudyActivityById(lecturerActor, activity.id_aktivitas)
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });
    await expect(
      getStudyActivityById(adminActor, activity.id_aktivitas)
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });

    await expect(listStudyActivities(lecturerActor, {})).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });
    await expect(listStudyActivities(adminActor, {})).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });

    // Update + optimistic lock 409
    const updated = await updateStudyActivity(studentA, activity.id_aktivitas, {
      judul_aktivitas: 'Belajar Prisma 7 Lanjut',
      waktu_mulai: '2026-12-06T09:00:00+07:00',
      durasi_menit: 120,
      row_version: 1,
    });
    expect(updated.row_version).toBe(2);
    expect(updated.durasi_menit).toBe(120);

    await expect(
      updateStudyActivity(studentA, activity.id_aktivitas, {
        judul_aktivitas: 'Stale Update',
        waktu_mulai: '2026-12-06T09:00:00+07:00',
        durasi_menit: 30,
        row_version: 1,
      })
    ).rejects.toBeInstanceOf(ConflictError);

    // Archive and verify history
    const archived = await archiveStudyActivity(studentA, activity.id_aktivitas);
    expect(archived.is_archived).toBe(true);
    expect(archived.tanggal_arsip).not.toBeNull();

    const activeList = await listStudyActivities(studentA, {});
    expect(activeList.items).toHaveLength(0);

    const history = await listStudyActivityHistory(studentA, {});
    expect(history.items.map((i) => i.id_aktivitas)).toContain(activity.id_aktivitas);
  });
});

