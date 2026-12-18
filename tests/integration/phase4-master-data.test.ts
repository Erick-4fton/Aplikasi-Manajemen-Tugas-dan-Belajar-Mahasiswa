import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { POST as loginRoute } from '@/app/api/auth/login/route';
import { GET as meRoute } from '@/app/api/auth/me/route';
import { clearAllAuthSessions } from '@/lib/auth-prisma-bridge';
import { ConflictError, ValidationError } from '@/lib/errors';
import { hashPassword, verifyPassword } from '@/lib/password';
import { prisma } from '@/lib/prisma';
import { buildLoginThrottleKey, clearLoginRateLimit } from '@/lib/rate-limit';
import { disconnectRedis } from '@/lib/redis';
import {
  archiveLecturer,
  archiveStudent,
  createLecturer,
  getStudentById,
  issueLecturerTemporaryPassword,
  issueStudentTemporaryPassword,
  restoreLecturer,
  restoreStudent,
  updateLecturerName,
  updateStudentName,
  updateStudentStatus,
} from '@/modules/accounts/service';
import { AuthGuardError } from '@/modules/auth/guard';
import type { AuthenticatedUser } from '@/modules/auth/types';
import {
  archiveCourse,
  createCourse,
  getCourseForLecturer,
  getCourseForStudent,
  listCoursesForStudent,
  updateCourseByAdmin,
  updateCourseByLecturer,
} from '@/modules/courses/service';
import { enrollStudent, updateEnrollmentStatus } from '@/modules/enrollments/service';

function extractCookieHeader(headers: Headers): string {
  const list = typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : [];
  const raw =
    list.length > 0 ? list : headers.get('set-cookie') ? [headers.get('set-cookie')!] : [];
  return raw.map((item) => item.split(';')[0]).join('; ');
}

describe('Phase 4 Master Data, Archive Lifecycle, Courses & Enrollment (T-ACC, T-ARCH, T-ENR)', () => {
  const prefix = `__test_p4_${Date.now()}`;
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

  const trackedUsernames: string[] = [];

  const cleanupTestData = async () => {
    await clearAllAuthSessions();
    for (const username of trackedUsernames) {
      await clearLoginRateLimit(buildLoginThrottleKey(username, '127.0.0.1'));
    }

    const testUsers = await prisma.user.findMany({
      where: { username: { startsWith: '__test_p4_' } },
      select: { id: true },
    });
    const testUserIds = testUsers.map((u) => u.id);

    const testCourses = await prisma.mataKuliah.findMany({
      where: { kode_mata_kuliah: { startsWith: 'MK98' } },
      select: { id_mata_kuliah: true },
    });
    const testCourseIds = testCourses.map((c) => c.id_mata_kuliah);

    const testStudents = await prisma.mahasiswa.findMany({
      where: { npm: { startsWith: 'T98' } },
      select: { id_mahasiswa: true },
    });
    const testStudentIds = testStudents.map((s) => s.id_mahasiswa);

    if (testUserIds.length > 0) {
      await prisma.notifikasi.deleteMany({
        where: { id_user: { in: testUserIds } },
      });
    }

    if (testCourseIds.length > 0 || testStudentIds.length > 0) {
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
      where: { npm: { startsWith: 'T98' } },
    });

    await prisma.guruDosen.deleteMany({
      where: { nip_guru: { startsWith: 'N98' } },
    });

    await prisma.user.deleteMany({
      where: { username: { startsWith: '__test_p4_' } },
    });
  };

  async function createTestStudent(suffix: string, password = 'Password123!') {
    const username = `${prefix}_mhs_${suffix}`;
    trackedUsernames.push(username);
    const npm = `T98${suffix}${String(Date.now()).slice(-6)}`.slice(0, 20);
    const passwordHash = await hashPassword(password);
    const now = new Date();

    return prisma.$transaction(async (tx) => {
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
          nama_lengkap: `Mahasiswa ${suffix}`,
          is_archived: false,
          created_at: now,
          updated_at: now,
        },
      });
      return { user, mahasiswa };
    });
  }

  beforeAll(async () => {
    await cleanupTestData();
  });

  afterAll(async () => {
    await cleanupTestData();
    await disconnectRedis();
    await prisma.$disconnect();
  });

  it('T-ACC-01: creates lecturer with 72h temp password, edits only nama_lengkap (REC-11), and revokes session on temp password/deactivation', async () => {
    const lecturerUsername = `${prefix}_dsn_acc`;
    trackedUsernames.push(lecturerUsername);
    const nip = `N98A${String(Date.now()).slice(-8)}`;

    const created = await createLecturer(adminActor, {
      nama_lengkap: 'Dr. Awaluddin',
      nip_guru: nip,
      username: lecturerUsername,
    });

    expect(created.temporaryPassword).toHaveLength(12);
    expect(created.lecturer.user.must_change_password).toBe(true);
    expect(created.lecturer.user.temporary_password_expires_at).not.toBeNull();

    const dbUser = await prisma.user.findUniqueOrThrow({
      where: { id: created.lecturer.id_user },
    });
    expect(
      await verifyPassword({ hash: dbUser.password, password: created.temporaryPassword })
    ).toBe(true);

    // REC-11: Attempting to overwrite nip_guru or username via updateLecturerName is ignored
    const updatedLecturer = await updateLecturerName(
      adminActor,
      created.lecturer.id_guru_dosen,
      {
        nama_lengkap: 'Prof. Awaluddin',
        nip_guru: 'N98_HACKED',
        username: 'hacked_lecturer',
      }
    );
    expect(updatedLecturer.nama_lengkap).toBe('Prof. Awaluddin');
    expect(updatedLecturer.nip_guru).toBe(nip);
    expect(updatedLecturer.user.username).toBe(lecturerUsername);

    const issuedLecturerTemp = await issueLecturerTemporaryPassword(
      adminActor,
      created.lecturer.id_guru_dosen
    );
    expect(issuedLecturerTemp.temporaryPassword).toHaveLength(12);
    expect(issuedLecturerTemp.temporaryPassword).not.toBe(created.temporaryPassword);

    // Student REC-11 + active session revocation on deactivation + temp password
    const student = await createTestStudent('acc1', 'Rahasia123!');
    const updatedStudent = await updateStudentName(
      adminActor,
      student.mahasiswa.id_mahasiswa,
      {
        nama_lengkap: 'Mahasiswa Terbarui',
        npm: 'T98_HACKED',
        username: 'hacked_mhs',
      }
    );
    expect(updatedStudent.nama_lengkap).toBe('Mahasiswa Terbarui');
    expect(updatedStudent.npm).toBe(student.mahasiswa.npm);
    expect(updatedStudent.user.username).toBe(student.user.username);

    // Log in student via HTTP route, then deactivate and confirm /api/auth/me rejects session
    const loginRes = await loginRoute(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
        },
        body: JSON.stringify({
          username: student.user.username,
          password: 'Rahasia123!',
        }),
      })
    );
    expect(loginRes.status).toBe(200);
    const cookieHeader = extractCookieHeader(loginRes.headers);
    expect(cookieHeader.length).toBeGreaterThan(0);

    await updateStudentStatus(adminActor, student.mahasiswa.id_mahasiswa, {
      is_active: false,
    });

    const meAfterDeactivate = await meRoute(
      new Request('http://localhost:3000/api/auth/me', {
        headers: { cookie: cookieHeader },
      })
    );
    expect(meAfterDeactivate.status).toBe(401);

    const issuedStudentTemp = await issueStudentTemporaryPassword(
      adminActor,
      student.mahasiswa.id_mahasiswa
    );
    expect(issuedStudentTemp.temporaryPassword).toHaveLength(12);
  });

  it('T-ARCH-01..06: archives/restores student without backfill, blocks lecturer archive with active course (422), protects FK RESTRICT, and locks archived course', async () => {
    const lecturerUser = `${prefix}_dsn_arch`;
    trackedUsernames.push(lecturerUser);
    const lecturerCreated = await createLecturer(adminActor, {
      nama_lengkap: 'Dosen Arsip Uji',
      nip_guru: `N98B${String(Date.now()).slice(-8)}`,
      username: lecturerUser,
    });
    const lecturerId = lecturerCreated.lecturer.id_guru_dosen;

    const student = await createTestStudent('arch1', 'Password123!');
    const course = await createCourse(adminActor, {
      kode_mata_kuliah: `MK98A${String(Date.now()).slice(-5)}`,
      nama_mata_kuliah: 'Algoritma Arsip',
      guru_dosen_id: lecturerId,
    });

    // T-ARCH-03: Hard delete blocked by FK RESTRICT while child records exist
    await enrollStudent(adminActor, {
      id_mahasiswa: student.mahasiswa.id_mahasiswa,
      id_mata_kuliah: course.id_mata_kuliah,
      tahun_akademik: '2025/2026',
      semester: 'Ganjil',
    });

    await expect(
      prisma.mataKuliah.delete({ where: { id_mata_kuliah: course.id_mata_kuliah } })
    ).rejects.toThrow();
    await expect(
      prisma.mahasiswa.delete({ where: { id_mahasiswa: student.mahasiswa.id_mahasiswa } })
    ).rejects.toThrow();
    await expect(
      prisma.guruDosen.delete({ where: { id_guru_dosen: lecturerId } })
    ).rejects.toThrow();

    // T-ARCH-05: Archiving lecturer with active course must fail with 422 ValidationError
    await expect(archiveLecturer(adminActor, lecturerId)).rejects.toBeInstanceOf(
      ValidationError
    );

    // T-ARCH-01: Archive student sets is_archived=true, tanggal_arsip!=null, is_active=false
    const archivedStudent = await archiveStudent(
      adminActor,
      student.mahasiswa.id_mahasiswa
    );
    expect(archivedStudent.is_archived).toBe(true);
    expect(archivedStudent.tanggal_arsip).not.toBeNull();
    expect(archivedStudent.user.is_active).toBe(false);

    // Create an academic task AFTER student is archived to test T-ARCH-04 (no backfill on restore)
    const prioritasSedang = await prisma.prioritas.findUniqueOrThrow({
      where: { nama_prioritas: 'Sedang' },
    });
    const taskWhileArchived = await prisma.tugas.create({
      data: {
        id_mata_kuliah: course.id_mata_kuliah,
        id_prioritas: prioritasSedang.id_prioritas,
        id_status: null,
        id_user: lecturerCreated.lecturer.id_user,
        id_pembuat_guru_dosen: lecturerId,
        id_mahasiswa_pemilik: null,
        task_type: 'academic',
        judul_tugas: 'Tugas Saat Mahasiswa Arsip',
        deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        is_closed: false,
        is_archived: false,
        row_version: 1,
        created_at: new Date(),
        updated_at: new Date(),
      },
    });

    // T-ARCH-04: Restore student reactivates login without backfilling missed task progress
    const restoredStudent = await restoreStudent(
      adminActor,
      student.mahasiswa.id_mahasiswa
    );
    expect(restoredStudent.is_archived).toBe(false);
    expect(restoredStudent.tanggal_arsip).toBeNull();
    expect(restoredStudent.user.is_active).toBe(true);

    const missedProgress = await prisma.progresTugasAkademik.findUnique({
      where: {
        id_tugas_id_mahasiswa: {
          id_tugas: taskWhileArchived.id_tugas,
          id_mahasiswa: student.mahasiswa.id_mahasiswa,
        },
      },
    });
    expect(missedProgress).toBeNull();

    // T-ARCH-02: Archive course locks updates (403 ForbiddenError) and unlocks lecturer archive
    const archivedCourse = await archiveCourse(adminActor, course.id_mata_kuliah);
    expect(archivedCourse.is_archived).toBe(true);
    expect(archivedCourse.tanggal_arsip).not.toBeNull();

    await expect(
      updateCourseByAdmin(adminActor, course.id_mata_kuliah, {
        kode_mata_kuliah: course.kode_mata_kuliah,
        nama_mata_kuliah: 'Tidak Boleh Berubah',
        guru_dosen_id: lecturerId,
        row_version: archivedCourse.row_version,
      })
    ).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });

    // T-ARCH-05 & T-ARCH-06: Now lecturer archive succeeds and restore reactivates login
    const archivedLecturer = await archiveLecturer(adminActor, lecturerId);
    expect(archivedLecturer.is_archived).toBe(true);
    expect(archivedLecturer.tanggal_arsip).not.toBeNull();
    expect(archivedLecturer.user.is_active).toBe(false);

    const restoredLecturer = await restoreLecturer(adminActor, lecturerId);
    expect(restoredLecturer.is_archived).toBe(false);
    expect(restoredLecturer.tanggal_arsip).toBeNull();
    expect(restoredLecturer.user.is_active).toBe(true);

    const detailCheck = await getStudentById(adminActor, student.mahasiswa.id_mahasiswa);
    expect(detailCheck.enrollments).toHaveLength(1);
  });

  it('T-ENR-01..05 & Course row_version 409: enforces duplicate/reactivation/status transitions, distributes open tasks idempotently, and checks 404/409', async () => {
    const dsn1User = `${prefix}_dsn_enr1`;
    const dsn2User = `${prefix}_dsn_enr2`;
    trackedUsernames.push(dsn1User, dsn2User);

    const dsn1 = await createLecturer(adminActor, {
      nama_lengkap: 'Dosen Satu',
      nip_guru: `N98C${String(Date.now()).slice(-8)}`,
      username: dsn1User,
    });
    const dsn2 = await createLecturer(adminActor, {
      nama_lengkap: 'Dosen Dua',
      nip_guru: `N98D${String(Date.now()).slice(-8)}`,
      username: dsn2User,
    });

    const dsn1Actor: AuthenticatedUser = {
      id: dsn1.lecturer.id_user,
      username: dsn1User,
      role: 'guru_dosen',
      isActive: true,
      mustChangePassword: false,
      temporaryPasswordExpiresAt: null,
      mahasiswaId: null,
      guruDosenId: dsn1.lecturer.id_guru_dosen,
      namaLengkap: dsn1.lecturer.nama_lengkap,
    };

    const dsn2Actor: AuthenticatedUser = {
      id: dsn2.lecturer.id_user,
      username: dsn2User,
      role: 'guru_dosen',
      isActive: true,
      mustChangePassword: false,
      temporaryPasswordExpiresAt: null,
      mahasiswaId: null,
      guruDosenId: dsn2.lecturer.id_guru_dosen,
      namaLengkap: dsn2.lecturer.nama_lengkap,
    };

    const course = await createCourse(adminActor, {
      kode_mata_kuliah: `MK98E${String(Date.now()).slice(-5)}`,
      nama_mata_kuliah: 'Pemrograman Web Lanjut',
      guru_dosen_id: dsn1.lecturer.id_guru_dosen,
    });

    // Lecturer optimistic locking & REC-12 isolation
    await expect(getCourseForLecturer(dsn2Actor, course.id_mata_kuliah)).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });

    const v2Course = await updateCourseByLecturer(dsn1Actor, course.id_mata_kuliah, {
      nama_mata_kuliah: 'Pemrograman Web Next',
      row_version: 1,
    });
    expect(v2Course.row_version).toBe(2);

    // Stale row_version = 1 throws 409 ConflictError
    await expect(
      updateCourseByLecturer(dsn1Actor, course.id_mata_kuliah, {
        nama_mata_kuliah: 'Stale Update',
        row_version: 1,
      })
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(
      updateCourseByAdmin(adminActor, course.id_mata_kuliah, {
        kode_mata_kuliah: course.kode_mata_kuliah,
        nama_mata_kuliah: 'Stale Admin Update',
        guru_dosen_id: dsn1.lecturer.id_guru_dosen,
        row_version: 1,
      })
    ).rejects.toBeInstanceOf(ConflictError);

    // Seed 3 academic tasks on course BEFORE student enrolls:
    // 1) Open & active (should distribute)
    // 2) Closed & active (must NOT distribute)
    // 3) Open & archived (must NOT distribute)
    const prioritasSedang = await prisma.prioritas.findUniqueOrThrow({
      where: { nama_prioritas: 'Sedang' },
    });
    const statusProgressDone = await prisma.statusTugas.findUniqueOrThrow({
      where: { nama_status: 'Selesai' },
    });
    const now = new Date();
    const openTask = await prisma.tugas.create({
      data: {
        id_mata_kuliah: course.id_mata_kuliah,
        id_prioritas: prioritasSedang.id_prioritas,
        id_status: null,
        id_user: dsn1.lecturer.id_user,
        id_pembuat_guru_dosen: dsn1.lecturer.id_guru_dosen,
        task_type: 'academic',
        judul_tugas: 'Tugas Terbuka Uji T-ENR-05',
        deadline: new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000),
        is_closed: false,
        is_archived: false,
        row_version: 1,
        created_at: now,
        updated_at: now,
      },
    });
    const closedTask = await prisma.tugas.create({
      data: {
        id_mata_kuliah: course.id_mata_kuliah,
        id_prioritas: prioritasSedang.id_prioritas,
        id_status: null,
        id_user: dsn1.lecturer.id_user,
        id_pembuat_guru_dosen: dsn1.lecturer.id_guru_dosen,
        task_type: 'academic',
        judul_tugas: 'Tugas Tertutup Uji T-ENR-05',
        deadline: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000),
        is_closed: true,
        is_archived: false,
        row_version: 1,
        created_at: now,
        updated_at: now,
      },
    });
    const archivedTask = await prisma.tugas.create({
      data: {
        id_mata_kuliah: course.id_mata_kuliah,
        id_prioritas: prioritasSedang.id_prioritas,
        id_status: null,
        id_user: dsn1.lecturer.id_user,
        id_pembuat_guru_dosen: dsn1.lecturer.id_guru_dosen,
        task_type: 'academic',
        judul_tugas: 'Tugas Arsip Uji T-ENR-05',
        deadline: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
        is_closed: false,
        is_archived: true,
        tanggal_arsip: now,
        row_version: 1,
        created_at: now,
        updated_at: now,
      },
    });

    const student = await createTestStudent('enr1');
    const unenrolledStudent = await createTestStudent('enr2');
    const archivedStudent = await createTestStudent('enr3');
    await archiveStudent(adminActor, archivedStudent.mahasiswa.id_mahasiswa);

    const unenrolledActor: AuthenticatedUser = {
      id: unenrolledStudent.user.id,
      username: unenrolledStudent.user.username,
      role: 'mahasiswa',
      isActive: true,
      mustChangePassword: false,
      temporaryPasswordExpiresAt: null,
      mahasiswaId: unenrolledStudent.mahasiswa.id_mahasiswa,
      guruDosenId: null,
      namaLengkap: unenrolledStudent.mahasiswa.nama_lengkap,
    };

    const studentActor: AuthenticatedUser = {
      id: student.user.id,
      username: student.user.username,
      role: 'mahasiswa',
      isActive: true,
      mustChangePassword: false,
      temporaryPasswordExpiresAt: null,
      mahasiswaId: student.mahasiswa.id_mahasiswa,
      guruDosenId: null,
      namaLengkap: student.mahasiswa.nama_lengkap,
    };

    // REC-12: Unenrolled student cannot view course detail (404)
    await expect(
      getCourseForStudent(unenrolledActor, course.id_mata_kuliah)
    ).rejects.toBeInstanceOf(AuthGuardError);
    await expect(
      getCourseForStudent(unenrolledActor, course.id_mata_kuliah)
    ).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });

    // T-ENR-03: Archived student rejected with 422
    await expect(
      enrollStudent(adminActor, {
        id_mahasiswa: archivedStudent.mahasiswa.id_mahasiswa,
        id_mata_kuliah: course.id_mata_kuliah,
        tahun_akademik: '2025/2026',
        semester: 'Ganjil',
      })
    ).rejects.toBeInstanceOf(ValidationError);

    // T-ENR-05: Late enrollment creates enrollment & distributes ONLY open non-archived task
    const firstEnroll = await enrollStudent(adminActor, {
      id_mahasiswa: student.mahasiswa.id_mahasiswa,
      id_mata_kuliah: course.id_mata_kuliah,
      tahun_akademik: '2025/2026',
      semester: 'Ganjil',
    });
    expect(firstEnroll.reactivated).toBe(false);
    expect(firstEnroll.distributedCount).toBe(1);

    const studentCoursesList = await listCoursesForStudent(studentActor, {});
    expect(studentCoursesList.items.some((i) => i.course.id_mata_kuliah === course.id_mata_kuliah)).toBe(true);

    const progressAfterEnroll = await prisma.progresTugasAkademik.findMany({
      where: { id_mahasiswa: student.mahasiswa.id_mahasiswa },
    });
    expect(progressAfterEnroll).toHaveLength(1);
    expect(progressAfterEnroll[0].id_tugas).toBe(openTask.id_tugas);

    const closedProgress = await prisma.progresTugasAkademik.findUnique({
      where: {
        id_tugas_id_mahasiswa: {
          id_tugas: closedTask.id_tugas,
          id_mahasiswa: student.mahasiswa.id_mahasiswa,
        },
      },
    });
    const archivedProgress = await prisma.progresTugasAkademik.findUnique({
      where: {
        id_tugas_id_mahasiswa: {
          id_tugas: archivedTask.id_tugas,
          id_mahasiswa: student.mahasiswa.id_mahasiswa,
        },
      },
    });
    expect(closedProgress).toBeNull();
    expect(archivedProgress).toBeNull();

    const notifRows = await prisma.notifikasi.findMany({
      where: {
        id_user: student.user.id,
        dedup_key: `academic_task_assigned:${openTask.id_tugas}:${student.mahasiswa.id_mahasiswa}`,
      },
    });
    expect(notifRows).toHaveLength(1);

    // T-ENR-01: Duplicate active enrollment in same period fails (422), different semester succeeds
    await expect(
      enrollStudent(adminActor, {
        id_mahasiswa: student.mahasiswa.id_mahasiswa,
        id_mata_kuliah: course.id_mata_kuliah,
        tahun_akademik: '2025/2026',
        semester: 'Ganjil',
      })
    ).rejects.toBeInstanceOf(ValidationError);

    const genapEnroll = await enrollStudent(adminActor, {
      id_mahasiswa: student.mahasiswa.id_mahasiswa,
      id_mata_kuliah: course.id_mata_kuliah,
      tahun_akademik: '2025/2026',
      semester: 'Genap',
    });
    expect(genapEnroll.reactivated).toBe(false);
    // Progress already exists for openTask so skipDuplicates / filter produces 0 duplicates
    expect(genapEnroll.distributedCount).toBe(0);

    // Simulate student finishing openTask before cancellation to verify REC-05 & T-ENR-04 retention
    await prisma.progresTugasAkademik.update({
      where: { id_progress: progressAfterEnroll[0].id_progress },
      data: { id_status: statusProgressDone.id_status },
    });

    // T-ENR-04: Cancel retains progress & rejects subsequent transition from Dibatalkan -> Selesai
    const cancelled = await updateEnrollmentStatus(
      adminActor,
      firstEnroll.enrollment.id_mahasiswa_mata_kuliah,
      { status: 'Dibatalkan' }
    );
    expect(cancelled.status).toBe('Dibatalkan');

    await expect(
      updateEnrollmentStatus(
        adminActor,
        firstEnroll.enrollment.id_mahasiswa_mata_kuliah,
        { status: 'Selesai' }
      )
    ).rejects.toBeInstanceOf(ValidationError);

    const retainedProgress = await prisma.progresTugasAkademik.findUniqueOrThrow({
      where: { id_progress: progressAfterEnroll[0].id_progress },
    });
    expect(retainedProgress.id_status).toBe(statusProgressDone.id_status);

    // T-ENR-02 & REC-05: Backdate tanggal_daftar then reactivate; original tanggal_daftar must be preserved
    const originalDate = new Date('2025-08-15T00:00:00.000Z');
    await prisma.enrollment.update({
      where: { id_mahasiswa_mata_kuliah: firstEnroll.enrollment.id_mahasiswa_mata_kuliah },
      data: { tanggal_daftar: originalDate },
    });

    const reactivated = await enrollStudent(adminActor, {
      id_mahasiswa: student.mahasiswa.id_mahasiswa,
      id_mata_kuliah: course.id_mata_kuliah,
      tahun_akademik: '2025/2026',
      semester: 'Ganjil',
    });
    expect(reactivated.reactivated).toBe(true);
    expect(reactivated.enrollment.status).toBe('Terdaftar');
    expect(reactivated.enrollment.tanggal_daftar.toISOString().slice(0, 10)).toBe('2025-08-15');

    // Progress was NOT reset back to 'Belum Dikerjakan'
    const preservedDoneProgress = await prisma.progresTugasAkademik.findUniqueOrThrow({
      where: { id_progress: progressAfterEnroll[0].id_progress },
    });
    expect(preservedDoneProgress.id_status).toBe(statusProgressDone.id_status);

    // REC-04: Enrollment with status 'Ditolak' cannot be reactivated
    await prisma.enrollment.create({
      data: {
        id_mahasiswa: unenrolledStudent.mahasiswa.id_mahasiswa,
        id_mata_kuliah: course.id_mata_kuliah,
        tahun_akademik: '2025/2026',
        semester: 'Ganjil',
        tanggal_daftar: originalDate,
        status: 'Ditolak',
        created_at: now,
        updated_at: now,
      },
    });
    await expect(
      enrollStudent(adminActor, {
        id_mahasiswa: unenrolledStudent.mahasiswa.id_mahasiswa,
        id_mata_kuliah: course.id_mata_kuliah,
        tahun_akademik: '2025/2026',
        semester: 'Ganjil',
      })
    ).rejects.toBeInstanceOf(ValidationError);

    // Archived course cannot receive enrollment (T-ENR-03)
    await archiveCourse(adminActor, course.id_mata_kuliah);
    await expect(
      enrollStudent(adminActor, {
        id_mahasiswa: unenrolledStudent.mahasiswa.id_mahasiswa,
        id_mata_kuliah: course.id_mata_kuliah,
        tahun_akademik: '2025/2026',
        semester: 'Genap',
      })
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

