import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '@/lib/password';
import { prisma } from '@/lib/prisma';
import { disconnectRedis } from '@/lib/redis';
import {
  createAcademicTask,
  getCourseProgressOverviewForLecturer,
  listAcademicMonitoringTasks,
} from '@/modules/academic-tasks/service';
import { createLecturer } from '@/modules/accounts/service';
import type { AuthenticatedUser } from '@/modules/auth/types';
import { createCourse } from '@/modules/courses/service';
import {
  getAdminDashboardData,
  getLecturerDashboardData,
  getStudentDashboardData,
} from '@/modules/dashboard/service';
import { enrollStudent } from '@/modules/enrollments/service';

describe('Phase 8B Prisma Query & N+1 Optimization Verification', () => {
  const prefix = `__test_p8_${Date.now()}`;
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
      where: { username: { startsWith: '__test_p8_' } },
      select: { id: true },
    });
    const testUserIds = testUsers.map((u) => u.id);

    const testStudents = await prisma.mahasiswa.findMany({
      where: { npm: { startsWith: 'T93' } },
      select: { id_mahasiswa: true },
    });
    const testStudentIds = testStudents.map((s) => s.id_mahasiswa);

    const testCourses = await prisma.mataKuliah.findMany({
      where: { kode_mata_kuliah: { startsWith: 'MK93' } },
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
      where: { npm: { startsWith: 'T93' } },
    });

    await prisma.guruDosen.deleteMany({
      where: { nip_guru: { startsWith: 'N93' } },
    });

    await prisma.user.deleteMany({
      where: { username: { startsWith: '__test_p8_' } },
    });
  };

  beforeAll(async () => {
    await cleanupTestData();
  });

  afterAll(async () => {
    await cleanupTestData();
    await disconnectRedis();
    await prisma.$disconnect();
  });

  it('distributes multiple open academic tasks in a single batch during late enrollment and loads dashboards/monitoring cleanly', async () => {
    const lecturerRes = await createLecturer(adminActor, {
      nama_lengkap: 'Dosen P8 Perf',
      nip_guru: `N93${String(Date.now()).slice(-8)}`,
      username: `${prefix}_dsn`,
    });
    const dsnActor: AuthenticatedUser = {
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
      kode_mata_kuliah: `MK93${String(Date.now()).slice(-6)}`,
      nama_mata_kuliah: 'Optimasi Basis Data',
      guru_dosen_id: dsnActor.guruDosenId!,
    });

    for (let i = 1; i <= 5; i += 1) {
      await createAcademicTask(dsnActor, {
        id_mata_kuliah: course.id_mata_kuliah,
        judul_tugas: `Tugas Batch ${i}`,
        deadline: new Date(Date.now() + i * 24 * 60 * 60 * 1000),
      });
    }

    const passwordHash = await hashPassword('Password123!');
    const now = new Date();
    const studentCreated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: `${prefix}_mhs`,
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
          npm: `T93${String(Date.now()).slice(-8)}`,
          nama_lengkap: 'Mahasiswa P8 Perf',
          is_archived: false,
          created_at: now,
          updated_at: now,
        },
      });
      return { user, mahasiswa };
    });

    const mhsActor: AuthenticatedUser = {
      id: studentCreated.user.id,
      username: studentCreated.user.username,
      role: 'mahasiswa',
      isActive: true,
      mustChangePassword: false,
      temporaryPasswordExpiresAt: null,
      mahasiswaId: studentCreated.mahasiswa.id_mahasiswa,
      guruDosenId: null,
      namaLengkap: studentCreated.mahasiswa.nama_lengkap,
    };

    const enrolled = await enrollStudent(adminActor, {
      id_mahasiswa: mhsActor.mahasiswaId!,
      id_mata_kuliah: course.id_mata_kuliah,
      tahun_akademik: '2025/2026',
      semester: 'Ganjil',
    });
    expect(enrolled.distributedCount).toBe(5);

    const [studentDash, lecturerDash, adminDash, overview, monitoring] = await Promise.all([
      getStudentDashboardData(mhsActor),
      getLecturerDashboardData(dsnActor),
      getAdminDashboardData(adminActor),
      getCourseProgressOverviewForLecturer(dsnActor, course.id_mata_kuliah),
      listAcademicMonitoringTasks(adminActor, { page: 1, limit: 20 }),
    ]);

    expect(studentDash.summary[1].value).toBe(5);
    expect(lecturerDash.summary[1].value).toBe(5);
    expect(adminDash.summary.length).toBe(4);
    expect(overview.tasks).toHaveLength(5);
    expect(monitoring.items.length).toBeGreaterThanOrEqual(5);
  });
});

