import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConflictError } from '@/lib/errors';
import { hashPassword } from '@/lib/password';
import { prisma } from '@/lib/prisma';
import { disconnectRedis } from '@/lib/redis';
import { distributeAcademicTaskForCourse } from '@/modules/academic-tasks/distribution';
import {
  closeAcademicTask,
  correctAcademicProgressByLecturer,
  createAcademicTask,
  getAcademicMonitoringTaskDetail,
  getAcademicTaskForStudent,
  getCourseProgressOverviewForLecturer,
  updateAcademicTask,
  updateStudentAcademicProgress,
} from '@/modules/academic-tasks/service';
import { archiveStudent, createLecturer } from '@/modules/accounts/service';
import type { AuthenticatedUser } from '@/modules/auth/types';
import { archiveCourse, createCourse } from '@/modules/courses/service';
import { enrollStudent } from '@/modules/enrollments/service';
import { createPersonalTask } from '@/modules/personal-tasks/service';

describe('Phase 6 Academic Tasks, Distribution, Lecturer Correction & Admin Monitoring (T-ACAD-01..15)', () => {
  const prefix = `__test_p6_${Date.now()}`;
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
      where: { username: { startsWith: '__test_p6_' } },
      select: { id: true },
    });
    const testUserIds = testUsers.map((u) => u.id);

    const testStudents = await prisma.mahasiswa.findMany({
      where: { npm: { startsWith: 'T96' } },
      select: { id_mahasiswa: true },
    });
    const testStudentIds = testStudents.map((s) => s.id_mahasiswa);

    const testCourses = await prisma.mataKuliah.findMany({
      where: { kode_mata_kuliah: { startsWith: 'MK96' } },
      select: { id_mata_kuliah: true },
    });
    const testCourseIds = testCourses.map((c) => c.id_mata_kuliah);

    if (testUserIds.length > 0) {
      await prisma.notifikasi.deleteMany({
        where: { id_user: { in: testUserIds } },
      });
    }

    if (testStudentIds.length > 0 || testCourseIds.length > 0 || testUserIds.length > 0) {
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
      where: { npm: { startsWith: 'T96' } },
    });

    await prisma.guruDosen.deleteMany({
      where: { nip_guru: { startsWith: 'N96' } },
    });

    await prisma.user.deleteMany({
      where: { username: { startsWith: '__test_p6_' } },
    });
  };

  async function createTestStudent(suffix: string): Promise<AuthenticatedUser> {
    const username = `${prefix}_mhs_${suffix}`;
    const npm = `T96${suffix}${String(Date.now()).slice(-6)}`.slice(0, 20);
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
          nama_lengkap: `Mahasiswa P6 ${suffix}`,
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

  async function createTestLecturer(suffix: string): Promise<AuthenticatedUser> {
    const res = await createLecturer(adminActor, {
      nama_lengkap: `Dosen P6 ${suffix}`,
      nip_guru: `N96${suffix}${String(Date.now()).slice(-6)}`.slice(0, 30),
      username: `${prefix}_dsn_${suffix}`,
    });
    return {
      id: res.lecturer.id_user,
      username: res.lecturer.user.username,
      role: 'guru_dosen',
      isActive: true,
      mustChangePassword: false,
      temporaryPasswordExpiresAt: null,
      mahasiswaId: null,
      guruDosenId: res.lecturer.id_guru_dosen,
      namaLengkap: res.lecturer.nama_lengkap,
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

  it('T-ACAD-01..08: creates academic tasks, distributes idempotently without overwriting, and handles late enrollment before/after close', async () => {
    const dsn1 = await createTestLecturer('a1');
    const dsn2 = await createTestLecturer('a2');
    const mhs1 = await createTestStudent('a1');
    const mhs2 = await createTestStudent('a2');
    const mhsLateOpen = await createTestStudent('a3');
    const mhsLateClosed = await createTestStudent('a4');
    const mhsArchived = await createTestStudent('a5');

    const course1 = await createCourse(adminActor, {
      kode_mata_kuliah: `MK96A${String(Date.now()).slice(-5)}`,
      nama_mata_kuliah: 'Arsitektur Perangkat Lunak',
      guru_dosen_id: dsn1.guruDosenId!,
    });
    const course2 = await createCourse(adminActor, {
      kode_mata_kuliah: `MK96B${String(Date.now()).slice(-5)}`,
      nama_mata_kuliah: 'Jaringan Komputer',
      guru_dosen_id: dsn2.guruDosenId!,
    });

    await enrollStudent(adminActor, {
      id_mahasiswa: mhs1.mahasiswaId!,
      id_mata_kuliah: course1.id_mata_kuliah,
      tahun_akademik: '2025/2026',
      semester: 'Ganjil',
    });
    await enrollStudent(adminActor, {
      id_mahasiswa: mhs2.mahasiswaId!,
      id_mata_kuliah: course1.id_mata_kuliah,
      tahun_akademik: '2025/2026',
      semester: 'Ganjil',
    });
    await enrollStudent(adminActor, {
      id_mahasiswa: mhsArchived.mahasiswaId!,
      id_mata_kuliah: course1.id_mata_kuliah,
      tahun_akademik: '2025/2026',
      semester: 'Ganjil',
    });
    await archiveStudent(adminActor, mhsArchived.mahasiswaId!);

    // T-ACAD-02: Unassigned course rejected (403)
    await expect(
      createAcademicTask(dsn1, {
        id_mata_kuliah: course2.id_mata_kuliah,
        judul_tugas: 'Tugas Terlarang',
        deadline: new Date(Date.now() + 86400000),
      })
    ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });

    // T-ACAD-01 & T-ACAD-03 & T-ACAD-08: Create task with past deadline (still open!)
    const pastDeadline = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const created = await createAcademicTask(dsn1, {
      id_mata_kuliah: course1.id_mata_kuliah,
      judul_tugas: 'Tugas 1 UML',
      deskripsi: 'Buat class diagram',
      deadline: pastDeadline,
    });
    expect(created.distributedCount).toBe(2); // mhs1 & mhs2 only; mhsArchived skipped

    // mhs1 updates progress to Sedang Dikerjakan
    const inProgressStatus = await prisma.statusTugas.findUniqueOrThrow({
      where: { nama_status: 'Sedang Dikerjakan' },
    });
    const mhs1Progress = await prisma.progresTugasAkademik.findUniqueOrThrow({
      where: {
        id_tugas_id_mahasiswa: {
          id_tugas: created.task.id_tugas,
          id_mahasiswa: mhs1.mahasiswaId!,
        },
      },
    });
    await updateStudentAcademicProgress(mhs1, created.task.id_tugas, {
      id_status: inProgressStatus.id_status,
      row_version: mhs1Progress.row_version,
    });

    // T-ACAD-04 & T-ACAD-05: Concurrent distribution re-run adds 0 rows and preserves mhs1 status
    const [d1, d2] = await Promise.all([
      prisma.$transaction((tx) =>
        distributeAcademicTaskForCourse(tx, created.task.id_tugas)
      ),
      prisma.$transaction((tx) =>
        distributeAcademicTaskForCourse(tx, created.task.id_tugas)
      ),
    ]);
    expect(d1).toBe(0);
    expect(d2).toBe(0);

    const mhs1ProgressCheck = await prisma.progresTugasAkademik.findUniqueOrThrow({
      where: { id_progress: mhs1Progress.id_progress },
    });
    expect(mhs1ProgressCheck.id_status).toBe(inProgressStatus.id_status);

    // T-ACAD-06 & T-ACAD-08: Late enrollment while task is open (even after deadline) receives progress
    const lateOpenEnroll = await enrollStudent(adminActor, {
      id_mahasiswa: mhsLateOpen.mahasiswaId!,
      id_mata_kuliah: course1.id_mata_kuliah,
      tahun_akademik: '2025/2026',
      semester: 'Ganjil',
    });
    expect(lateOpenEnroll.distributedCount).toBe(1);

    // T-ACAD-07: Close task, then late enrollment receives 0 new progress
    const closedTask = await closeAcademicTask(dsn1, created.task.id_tugas);
    expect(closedTask.is_closed).toBe(true);

    const lateClosedEnroll = await enrollStudent(adminActor, {
      id_mahasiswa: mhsLateClosed.mahasiswaId!,
      id_mata_kuliah: course1.id_mata_kuliah,
      tahun_akademik: '2025/2026',
      semester: 'Ganjil',
    });
    expect(lateClosedEnroll.distributedCount).toBe(0);

    const overview = await getCourseProgressOverviewForLecturer(
      dsn1,
      course1.id_mata_kuliah
    );
    expect(overview.tasks).toHaveLength(1);
    expect(overview.tasks[0].stats.total).toBe(3);
  });

  it('T-ACAD-09..15 & Concurrency Races: enforces student/lecturer/admin boundaries, close/archive locks, monitoring read-only, and 409 Conflict races', async () => {
    const dsn1 = await createTestLecturer('b1');
    const dsnOther = await createTestLecturer('b2');
    const mhs1 = await createTestStudent('b1');
    const mhsUnenrolled = await createTestStudent('b2');

    const course = await createCourse(adminActor, {
      kode_mata_kuliah: `MK96C${String(Date.now()).slice(-5)}`,
      nama_mata_kuliah: 'Pemrograman Paralel',
      guru_dosen_id: dsn1.guruDosenId!,
    });
    await enrollStudent(adminActor, {
      id_mahasiswa: mhs1.mahasiswaId!,
      id_mata_kuliah: course.id_mata_kuliah,
      tahun_akademik: '2025/2026',
      semester: 'Ganjil',
    });

    const { task } = await createAcademicTask(dsn1, {
      id_mata_kuliah: course.id_mata_kuliah,
      judul_tugas: 'Lab Threading',
      deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
    });

    const statusInProgress = await prisma.statusTugas.findUniqueOrThrow({
      where: { nama_status: 'Sedang Dikerjakan' },
    });
    const statusDone = await prisma.statusTugas.findUniqueOrThrow({
      where: { nama_status: 'Selesai' },
    });

    // T-ACAD-09: Student views & updates own progress
    const studentView = await getAcademicTaskForStudent(mhs1, task.id_tugas);
    expect(studentView.progress.row_version).toBe(1);

    // T-ACAD-10: Foreign/unenrolled student receives 404
    await expect(
      getAcademicTaskForStudent(mhsUnenrolled, task.id_tugas)
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });
    await expect(
      updateStudentAcademicProgress(mhsUnenrolled, task.id_tugas, {
        id_status: statusDone.id_status,
        row_version: 1,
      })
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });

    // Concurrency Race 1: Student update vs Lecturer correction at same row_version=1
    const [rStudent, rLecturer] = await Promise.allSettled([
      updateStudentAcademicProgress(mhs1, task.id_tugas, {
        id_status: statusInProgress.id_status,
        row_version: 1,
      }),
      correctAcademicProgressByLecturer(dsn1, studentView.progress.id_progress, {
        id_status: statusDone.id_status,
        row_version: 1,
      }),
    ]);

    const fulfilledCount = [rStudent, rLecturer].filter(
      (r) => r.status === 'fulfilled'
    ).length;
    const rejectedResults = [rStudent, rLecturer].filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected'
    );
    expect(fulfilledCount).toBe(1);
    expect(rejectedResults).toHaveLength(1);
    expect(rejectedResults[0].reason).toBeInstanceOf(ConflictError);

    // Concurrency Race 2: Two concurrent lecturer edits on same academic task definition
    const [tEdit1, tEdit2] = await Promise.allSettled([
      updateAcademicTask(dsn1, task.id_tugas, {
        judul_tugas: 'Lab Threading v2-A',
        deadline: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
        row_version: 1,
      }),
      updateAcademicTask(dsn1, task.id_tugas, {
        judul_tugas: 'Lab Threading v2-B',
        deadline: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
        row_version: 1,
      }),
    ]);
    expect([tEdit1, tEdit2].filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejectedEdit = [tEdit1, tEdit2].find(
      (r): r is PromiseRejectedResult => r.status === 'rejected'
    );
    expect(rejectedEdit?.reason).toBeInstanceOf(ConflictError);

    // T-ACAD-12: Admin cannot mutate progress (403); unassigned lecturer gets 404
    const latestProgress = await prisma.progresTugasAkademik.findUniqueOrThrow({
      where: { id_progress: studentView.progress.id_progress },
    });
    await expect(
      correctAcademicProgressByLecturer(adminActor, latestProgress.id_progress, {
        id_status: statusDone.id_status,
        row_version: latestProgress.row_version,
      })
    ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
    await expect(
      correctAcademicProgressByLecturer(dsnOther, latestProgress.id_progress, {
        id_status: statusDone.id_status,
        row_version: latestProgress.row_version,
      })
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });

    // T-ACAD-13 & T-ACAD-14: Close task -> student blocked (403), lecturer correction succeeds + records actor
    await closeAcademicTask(dsn1, task.id_tugas);

    await expect(
      updateStudentAcademicProgress(mhs1, task.id_tugas, {
        id_status: statusInProgress.id_status,
        row_version: latestProgress.row_version,
      })
    ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });

    const correctedAfterClose = await correctAcademicProgressByLecturer(
      dsn1,
      latestProgress.id_progress,
      {
        id_status: statusDone.id_status,
        row_version: latestProgress.row_version,
      }
    );
    expect(correctedAfterClose.id_status).toBe(statusDone.id_status);
    expect(correctedAfterClose.id_user_diubah_oleh).toBe(dsn1.id);

    // Admin read-only monitoring can read academic task, but returns 404 for personal tasks
    const monitoringDetail = await getAcademicMonitoringTaskDetail(
      adminActor,
      task.id_tugas
    );
    expect(monitoringDetail.progress).toHaveLength(1);

    const personalTask = await createPersonalTask(mhs1, {
      judul_tugas: 'Tugas Pribadi Rahasia P6',
      deadline: new Date(Date.now() + 86400000),
    });
    await expect(
      getAcademicMonitoringTaskDetail(adminActor, personalTask.id_tugas)
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });

    // T-ACAD-15: Archive academic task -> BOTH student & lecturer progress mutations rejected (403)
    await prisma.tugas.update({
      where: { id_tugas: task.id_tugas },
      data: { is_archived: true, tanggal_arsip: new Date() },
    });

    await expect(
      updateStudentAcademicProgress(mhs1, task.id_tugas, {
        id_status: statusInProgress.id_status,
        row_version: correctedAfterClose.row_version,
      })
    ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });

    await expect(
      correctAcademicProgressByLecturer(dsn1, correctedAfterClose.id_progress, {
        id_status: statusInProgress.id_status,
        row_version: correctedAfterClose.row_version,
      })
    ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });

    await archiveCourse(adminActor, course.id_mata_kuliah);
  });
});

