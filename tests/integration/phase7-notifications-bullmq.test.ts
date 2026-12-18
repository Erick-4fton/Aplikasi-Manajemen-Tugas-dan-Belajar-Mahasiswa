import { Queue, QueueEvents } from 'bullmq';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createQueueRedisConnection } from '@/jobs/connection';
import {
  CLEANUP_SCHEDULER_ID,
  DISPATCH_SCHEDULER_ID,
  registerNotificationJobSchedulers,
} from '@/jobs/scheduler';
import { createNotificationsWorker } from '@/jobs/worker';
import { hashPassword } from '@/lib/password';
import { prisma } from '@/lib/prisma';
import { disconnectRedis } from '@/lib/redis';
import { getJakartaDayUtcRange } from '@/lib/timezone';
import { createAcademicTask, updateStudentAcademicProgress } from '@/modules/academic-tasks/service';
import {
  archiveStudent,
  createLecturer,
  updateStudentStatus,
} from '@/modules/accounts/service';
import type { AuthenticatedUser } from '@/modules/auth/types';
import { createCourse } from '@/modules/courses/service';
import {
  getAdminDashboardData,
  getLecturerDashboardData,
  getStudentDashboardData,
} from '@/modules/dashboard/service';
import { enrollStudent } from '@/modules/enrollments/service';
import {
  cleanupOldNotifications,
  dispatchAcademicTaskDeadlines,
  dispatchStudyActivityReminders,
  listNotificationsForUser,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/modules/notifications/service';
import { createPersonalTask } from '@/modules/personal-tasks/service';
import { createStudyActivity } from '@/modules/study-activities/service';

describe('Phase 7 Notifications, BullMQ 6.7.10 Worker/Scheduler & Dashboards (T-NOTIF-01..09)', () => {
  const prefix = `__test_p7_${Date.now()}`;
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
      where: { username: { startsWith: '__test_p7_' } },
      select: { id: true },
    });
    const testUserIds = testUsers.map((u) => u.id);

    const testStudents = await prisma.mahasiswa.findMany({
      where: { npm: { startsWith: 'T95' } },
      select: { id_mahasiswa: true },
    });
    const testStudentIds = testStudents.map((s) => s.id_mahasiswa);

    const testCourses = await prisma.mataKuliah.findMany({
      where: { kode_mata_kuliah: { startsWith: 'MK95' } },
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
      where: { npm: { startsWith: 'T95' } },
    });

    await prisma.guruDosen.deleteMany({
      where: { nip_guru: { startsWith: 'N95' } },
    });

    await prisma.user.deleteMany({
      where: { username: { startsWith: '__test_p7_' } },
    });
  };

  async function createTestStudent(suffix: string): Promise<AuthenticatedUser> {
    const username = `${prefix}_mhs_${suffix}`;
    const npm = `T95${suffix}${String(Date.now()).slice(-6)}`.slice(0, 20);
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
          nama_lengkap: `Mahasiswa P7 ${suffix}`,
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
      nama_lengkap: `Dosen P7 ${suffix}`,
      nip_guru: `N95${suffix}${String(Date.now()).slice(-6)}`.slice(0, 30),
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

  it('T-NOTIF-01..04: scopes inbox to owner, rejects foreign markRead (404), and deduplicates assignment notifications for 3 students', async () => {
    const dsn = await createTestLecturer('n1');
    const mhs1 = await createTestStudent('n1');
    const mhs2 = await createTestStudent('n2');
    const mhs3 = await createTestStudent('n3');

    const course = await createCourse(adminActor, {
      kode_mata_kuliah: `MK95A${String(Date.now()).slice(-5)}`,
      nama_mata_kuliah: 'Pengujian Perangkat Lunak',
      guru_dosen_id: dsn.guruDosenId!,
    });

    await Promise.all([
      enrollStudent(adminActor, {
        id_mahasiswa: mhs1.mahasiswaId!,
        id_mata_kuliah: course.id_mata_kuliah,
        tahun_akademik: '2025/2026',
        semester: 'Ganjil',
      }),
      enrollStudent(adminActor, {
        id_mahasiswa: mhs2.mahasiswaId!,
        id_mata_kuliah: course.id_mata_kuliah,
        tahun_akademik: '2025/2026',
        semester: 'Ganjil',
      }),
      enrollStudent(adminActor, {
        id_mahasiswa: mhs3.mahasiswaId!,
        id_mata_kuliah: course.id_mata_kuliah,
        tahun_akademik: '2025/2026',
        semester: 'Ganjil',
      }),
    ]);

    // T-NOTIF-04: Distributed to 3 students => 3 assignment notifications
    const { task, distributedCount } = await createAcademicTask(dsn, {
      id_mata_kuliah: course.id_mata_kuliah,
      judul_tugas: 'Tugas Notifikasi 3 Mahasiswa',
      deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    });
    expect(distributedCount).toBe(3);

    // T-NOTIF-01: Each student sees only own notifications
    const list1 = await listNotificationsForUser(mhs1, {});
    expect(list1.items).toHaveLength(1);
    expect(list1.unreadCount).toBe(1);
    expect(list1.items[0].resourceUrl).toBe(`/mahasiswa/academic-tasks/${task.id_tugas}`);

    // T-NOTIF-02: Marking another user's notification read fails with 404
    await expect(
      markNotificationRead(mhs2, list1.items[0].id_notifikasi)
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });

    // Own markRead is idempotent; markAllRead clears unread count
    const read1 = await markNotificationRead(mhs1, list1.items[0].id_notifikasi);
    expect(read1.is_read).toBe(true);
    const list1After = await listNotificationsForUser(mhs1, {});
    expect(list1After.unreadCount).toBe(0);

    const markedAll2 = await markAllNotificationsRead(mhs2);
    expect(markedAll2.updatedCount).toBe(1);
    expect((await listNotificationsForUser(mhs3, {})).unreadCount).toBe(1);

    // T-NOTIF-03: Duplicate insert with same (id_user, dedup_key) adds 0 rows
    const dupInsert = await prisma.notifikasi.createMany({
      data: [
        {
          id_user: mhs1.id,
          tipe: 'academic_task_assigned',
          judul: 'Duplicate',
          pesan: 'Duplicate',
          dedup_key: `academic_task_assigned:${task.id_tugas}:${mhs1.mahasiswaId!}`,
          tanggal_dibuat: new Date(),
        },
      ],
      skipDuplicates: true,
    });
    expect(dupInsert.count).toBe(0);
  });

  it('T-NOTIF-05..09, BullMQ 6.7.10 Worker/Scheduler & Dashboards: dispatches H-1 deadlines, 60m study reminders, skips personal/inactive/archived, and runs cleanup via BullMQ', async () => {
    const dsn = await createTestLecturer('n2');
    const mhsActive = await createTestStudent('b1');
    const mhsFinished = await createTestStudent('b2');
    const mhsInactive = await createTestStudent('b3');
    const mhsArchived = await createTestStudent('b4');

    const course = await createCourse(adminActor, {
      kode_mata_kuliah: `MK95B${String(Date.now()).slice(-5)}`,
      nama_mata_kuliah: 'Komputasi Awan',
      guru_dosen_id: dsn.guruDosenId!,
    });

    for (const student of [mhsActive, mhsFinished, mhsInactive, mhsArchived]) {
      await enrollStudent(adminActor, {
        id_mahasiswa: student.mahasiswaId!,
        id_mata_kuliah: course.id_mata_kuliah,
        tahun_akademik: '2025/2026',
        semester: 'Ganjil',
      });
    }

    // Controlled reference time: 2026-12-10 10:00 WIB (03:00 UTC)
    const refNow = new Date('2026-12-10T03:00:00.000Z');
    const tomorrowRange = getJakartaDayUtcRange(1, refNow);
    const tomorrowDeadline = new Date(tomorrowRange.startUtc.getTime() + 10 * 60 * 60 * 1000);

    // H-1 Academic Task
    const { task: h1AcademicTask } = await createAcademicTask(dsn, {
      id_mata_kuliah: course.id_mata_kuliah,
      judul_tugas: 'Tugas H-1 Cloud',
      deadline: tomorrowDeadline,
    });

    // Mark mhsFinished as Selesai so they are excluded from H-1 reminder
    const statusDone = await prisma.statusTugas.findUniqueOrThrow({
      where: { nama_status: 'Selesai' },
    });
    await updateStudentAcademicProgress(mhsFinished, h1AcademicTask.id_tugas, {
      id_status: statusDone.id_status,
      row_version: 1,
    });

    // T-NOTIF-06: Personal task with H-1 deadline must NOT generate any deadline notification
    await createPersonalTask(mhsActive, {
      judul_tugas: 'Tugas Pribadi H-1',
      deadline: tomorrowDeadline,
    });

    // T-NOTIF-08: Study activity starting in 30m (Direncanakan vs Selesai)
    const statusDirencanakan = await prisma.statusBelajar.findUniqueOrThrow({
      where: { nama_status: 'Direncanakan' },
    });
    const statusBelajarSelesai = await prisma.statusBelajar.findUniqueOrThrow({
      where: { nama_status: 'Selesai' },
    });
    const in30Min = new Date(refNow.getTime() + 30 * 60 * 1000);

    await createStudyActivity(mhsActive, {
      judul_aktivitas: 'Review Kubernetes',
      waktu_mulai: in30Min,
      durasi_menit: 45,
      id_status_belajar: statusDirencanakan.id_status_belajar,
    });
    await createStudyActivity(mhsActive, {
      judul_aktivitas: 'Review Selesai',
      waktu_mulai: in30Min,
      durasi_menit: 30,
      id_status_belajar: statusBelajarSelesai.id_status_belajar,
    });

    // T-NOTIF-09: Deactivate mhsInactive & archive mhsArchived BEFORE dispatching reminders
    await updateStudentStatus(adminActor, mhsInactive.mahasiswaId!, { is_active: false });
    await archiveStudent(adminActor, mhsArchived.mahasiswaId!);

    // Clear initial assignment notifications so counts below strictly test scheduled reminders
    await prisma.notifikasi.deleteMany({
      where: {
        id_user: {
          in: [mhsActive.id, mhsFinished.id, mhsInactive.id, mhsArchived.id],
        },
      },
    });

    const deadlineCountFirst = await dispatchAcademicTaskDeadlines(refNow);
    expect(deadlineCountFirst).toBe(1); // Only mhsActive!
    expect(await dispatchAcademicTaskDeadlines(refNow)).toBe(0); // Idempotent

    const studyCountFirst = await dispatchStudyActivityReminders(refNow);
    expect(studyCountFirst).toBe(1); // Only Direncanakan for mhsActive
    expect(await dispatchStudyActivityReminders(refNow)).toBe(0); // Idempotent

    const mhsActiveNotifs = await listNotificationsForUser(mhsActive, {});
    expect(mhsActiveNotifs.items.map((n) => n.tipe).sort()).toEqual([
      'academic_task_deadline',
      'study_activity_reminder',
    ]);

    // T-NOTIF-05: Retention cleanup removes notifications older than 90 days
    const oldDate = new Date(refNow.getTime() - 95 * 24 * 60 * 60 * 1000);
    const recentDate = new Date(refNow.getTime() - 10 * 24 * 60 * 60 * 1000);
    await prisma.notifikasi.createMany({
      data: [
        {
          id_user: mhsActive.id,
          tipe: 'academic_task_assigned',
          judul: 'Notif Lama >90 Hari',
          pesan: 'Harus terhapus',
          dedup_key: `test_old_${Date.now()}`,
          tanggal_dibuat: oldDate,
        },
        {
          id_user: mhsActive.id,
          tipe: 'academic_task_assigned',
          judul: 'Notif Baru 10 Hari',
          pesan: 'Harus bertahan',
          dedup_key: `test_recent_${Date.now()}`,
          tanggal_dibuat: recentDate,
        },
      ],
    });

    const deletedCount = await cleanupOldNotifications(90, refNow);
    expect(deletedCount).toBeGreaterThanOrEqual(1);
    const remainingOld = await prisma.notifikasi.count({
      where: { id_user: mhsActive.id, judul: 'Notif Lama >90 Hari' },
    });
    const remainingRecent = await prisma.notifikasi.count({
      where: { id_user: mhsActive.id, judul: 'Notif Baru 10 Hari' },
    });
    expect(remainingOld).toBe(0);
    expect(remainingRecent).toBe(1);

    // BullMQ 6.7.10 Worker + Scheduler integration test against Redis 8.0.6
    const testQueueName = `notifications_p7_test_${Date.now()}`;
    const testQueue = new Queue(testQueueName, {
      connection: createQueueRedisConnection(),
    });
    const queueEvents = new QueueEvents(testQueueName, {
      connection: createQueueRedisConnection(),
    });
    const worker = createNotificationsWorker(testQueueName);

    try {
      const registered = await registerNotificationJobSchedulers(testQueue);
      expect(registered.schedulers).toEqual([
        DISPATCH_SCHEDULER_ID,
        CLEANUP_SCHEDULER_ID,
      ]);

      const dispatchJob = await testQueue.add('notifications-dispatch', {
        triggeredAt: refNow.toISOString(),
      });
      const dispatchResult = await dispatchJob.waitUntilFinished(queueEvents, 15000);
      expect(dispatchResult).toEqual({
        deadlineCount: 0,
        studyCount: 0,
        total: 0,
      });

      const cleanupJob = await testQueue.add('notifications-cleanup', {
        triggeredAt: refNow.toISOString(),
      });
      const cleanupResult = await cleanupJob.waitUntilFinished(queueEvents, 15000);
      expect(cleanupResult).toEqual({ deletedCount: 0 });
    } finally {
      await worker.close();
      await queueEvents.close();
      await testQueue.obliterate({ force: true });
      await testQueue.close();
    }

    // 3-Role Dashboards + role isolation check
    const studentDash = await getStudentDashboardData(mhsActive, refNow);
    expect(studentDash.summary).toHaveLength(4);
    expect(studentDash.items.length).toBeGreaterThanOrEqual(1);

    const lecturerDash = await getLecturerDashboardData(dsn);
    expect(lecturerDash.summary).toHaveLength(3);
    expect(lecturerDash.items.length).toBeGreaterThanOrEqual(1);

    const adminDash = await getAdminDashboardData(adminActor);
    expect(adminDash.summary).toHaveLength(4);

    await expect(getAdminDashboardData(mhsActive)).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });
  });
});

