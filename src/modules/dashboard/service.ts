import { ForbiddenError } from '@/lib/errors';
import { prisma } from '@/lib/prisma';
import type { AuthenticatedUser } from '@/modules/auth/types';

export interface DashboardSummaryCard {
  label: string;
  value: number;
  hint: string;
  icon?: string;
}

export interface UnifiedStudentDashboardTask {
  key: string;
  idTugas: string;
  taskType: 'academic' | 'personal';
  judulTugas: string;
  courseLabel: string;
  priorityLabel: string;
  statusLabel: string;
  isClosed: boolean;
  deadlineIso: string;
  actionHref: string;
  actionLabel: string;
}

export interface UpcomingStudySessionItem {
  idAktivitas: string;
  judulAktivitas: string;
  courseCode: string | null;
  waktuMulaiIso: string;
  durasiMenit: number;
  statusLabel: string;
}

/**
 * Mengambil ringkasan dashboard terpadu (Unified Split Focus: Tugas Akademik + Pribadi + Jadwal Belajar)
 * untuk Mahasiswa (`ST-01`), sambil mempertahankan kompatibilitas field legacy (`items`, `summary[0..2]`).
 */
export async function getStudentDashboardData(
  actor: AuthenticatedUser,
  now: Date = new Date()
) {
  if (!actor.isActive || actor.role !== 'mahasiswa' || actor.mahasiswaId === null) {
    throw new ForbiddenError('Hanya Mahasiswa aktif yang dapat mengakses dashboard ini.');
  }

  const [
    activePersonalCount,
    unfinishedAcademicCount,
    upcomingStudyCount,
    unreadNotificationCount,
    nearestPersonalTasks,
    nearestAcademicProgress,
    upcomingStudyRows,
  ] = await Promise.all([
    prisma.tugas.count({
      where: {
        id_mahasiswa_pemilik: actor.mahasiswaId,
        task_type: 'personal',
        is_archived: false,
      },
    }),
    prisma.progresTugasAkademik.count({
      where: {
        id_mahasiswa: actor.mahasiswaId,
        statusTugas: { nama_status: { not: 'Selesai' } },
        tugas: { task_type: 'academic', is_archived: false },
      },
    }),
    prisma.aktivitasBelajar.count({
      where: {
        id_mahasiswa: actor.mahasiswaId,
        is_archived: false,
        waktu_mulai: { gte: now },
      },
    }),
    prisma.notifikasi.count({
      where: { id_user: actor.id, is_read: false },
    }),
    prisma.tugas.findMany({
      where: {
        id_mahasiswa_pemilik: actor.mahasiswaId,
        task_type: 'personal',
        is_archived: false,
      },
      orderBy: [{ deadline: 'asc' }, { id_tugas: 'asc' }],
      take: 5,
      include: {
        prioritas: { select: { nama_prioritas: true } },
        statusTugas: { select: { nama_status: true } },
        mataKuliah: {
          select: { kode_mata_kuliah: true, nama_mata_kuliah: true },
        },
      },
    }),
    prisma.progresTugasAkademik.findMany({
      where: {
        id_mahasiswa: actor.mahasiswaId,
        statusTugas: { nama_status: { not: 'Selesai' } },
        tugas: { task_type: 'academic', is_archived: false },
      },
      orderBy: [{ tugas: { deadline: 'asc' } }, { id_progress: 'asc' }],
      take: 5,
      include: {
        statusTugas: { select: { nama_status: true } },
        tugas: {
          select: {
            id_tugas: true,
            judul_tugas: true,
            deadline: true,
            is_closed: true,
            prioritas: { select: { nama_prioritas: true } },
            mataKuliah: {
              select: { kode_mata_kuliah: true, nama_mata_kuliah: true },
            },
          },
        },
      },
    }),
    prisma.aktivitasBelajar.findMany({
      where: {
        id_mahasiswa: actor.mahasiswaId,
        is_archived: false,
        waktu_mulai: { gte: now },
      },
      orderBy: [{ waktu_mulai: 'asc' }, { id_aktivitas: 'asc' }],
      take: 3,
      include: {
        statusBelajar: { select: { nama_status: true } },
        mataKuliah: { select: { kode_mata_kuliah: true } },
      },
    }),
  ]);

  const summary: DashboardSummaryCard[] = [
    {
      label: 'Tugas Personal Aktif',
      value: activePersonalCount,
      hint: 'Belum diarsipkan',
      icon: 'bi-check2-square',
    },
    {
      label: 'Progres Akademik Belum Selesai',
      value: unfinishedAcademicCount,
      hint: 'Tugas akademik aktif',
      icon: 'bi-mortarboard',
    },
    {
      label: 'Aktivitas Belajar Terjadwal',
      value: upcomingStudyCount,
      hint: 'Akan datang',
      icon: 'bi-calendar-event',
    },
    {
      label: 'Notifikasi Belum Dibaca',
      value: unreadNotificationCount,
      hint: 'Inbox pengingat aktif',
      icon: 'bi-bell',
    },
  ];

  const unifiedTasks: UnifiedStudentDashboardTask[] = [
    ...nearestAcademicProgress.map((prog) => ({
      key: `academic-${prog.id_progress.toString()}`,
      idTugas: prog.tugas.id_tugas.toString(),
      taskType: 'academic' as const,
      judulTugas: prog.tugas.judul_tugas,
      courseLabel: prog.tugas.mataKuliah
        ? `${prog.tugas.mataKuliah.kode_mata_kuliah} — ${prog.tugas.mataKuliah.nama_mata_kuliah}`
        : 'Mata Kuliah',
      priorityLabel: prog.tugas.prioritas.nama_prioritas,
      statusLabel: prog.statusTugas.nama_status,
      isClosed: prog.tugas.is_closed,
      deadlineIso: prog.tugas.deadline.toISOString(),
      actionHref: `/mahasiswa/academic-tasks/${prog.tugas.id_tugas.toString()}`,
      actionLabel: prog.tugas.is_closed ? 'Lihat Detail' : 'Update Progres',
    })),
    ...nearestPersonalTasks.map((task) => ({
      key: `personal-${task.id_tugas.toString()}`,
      idTugas: task.id_tugas.toString(),
      taskType: 'personal' as const,
      judulTugas: task.judul_tugas,
      courseLabel: task.mataKuliah
        ? `${task.mataKuliah.kode_mata_kuliah} — ${task.mataKuliah.nama_mata_kuliah}`
        : 'Umum (Pribadi)',
      priorityLabel: task.prioritas.nama_prioritas,
      statusLabel: task.statusTugas?.nama_status ?? 'Belum Dikerjakan',
      isClosed: false,
      deadlineIso: task.deadline.toISOString(),
      actionHref: `/mahasiswa/tasks/personal/${task.id_tugas.toString()}`,
      actionLabel: 'Detail',
    })),
  ]
    .sort((a, b) => a.deadlineIso.localeCompare(b.deadlineIso))
    .slice(0, 6);

  const upcomingStudySessions: UpcomingStudySessionItem[] = upcomingStudyRows.map((row) => ({
    idAktivitas: row.id_aktivitas.toString(),
    judulAktivitas: row.judul_aktivitas,
    courseCode: row.mataKuliah?.kode_mata_kuliah ?? null,
    waktuMulaiIso: row.waktu_mulai.toISOString(),
    durasiMenit: row.durasi_menit,
    statusLabel: row.statusBelajar.nama_status,
  }));

  return {
    summary,
    unreadNotificationCount,
    itemsTitle: 'Tugas Personal Terdekat',
    items: nearestPersonalTasks,
    unifiedTasks,
    upcomingStudySessions,
  };
}

/**
 * Mengambil ringkasan dashboard untuk Guru/Dosen (`GD-01`).
 */
export async function getLecturerDashboardData(actor: AuthenticatedUser) {
  if (!actor.isActive || actor.role !== 'guru_dosen' || actor.guruDosenId === null) {
    throw new ForbiddenError('Hanya Guru/Dosen aktif yang dapat mengakses dashboard ini.');
  }

  const assignedCourses = await prisma.mataKuliah.findMany({
    where: {
      guru_dosen_id: actor.guruDosenId,
      is_archived: false,
    },
    select: { id_mata_kuliah: true },
  });
  const courseIds = assignedCourses.map((c) => c.id_mata_kuliah);

  const [
    openAcademicCount,
    unfinishedProgressCount,
    unreadNotificationCount,
    latestTasks,
  ] = await Promise.all([
    courseIds.length === 0
      ? Promise.resolve(0)
      : prisma.tugas.count({
          where: {
            task_type: 'academic',
            id_mata_kuliah: { in: courseIds },
            is_closed: false,
            is_archived: false,
          },
        }),
    courseIds.length === 0
      ? Promise.resolve(0)
      : prisma.progresTugasAkademik.count({
          where: {
            tugas: {
              task_type: 'academic',
              id_mata_kuliah: { in: courseIds },
              is_archived: false,
            },
            statusTugas: { nama_status: { not: 'Selesai' } },
          },
        }),
    prisma.notifikasi.count({
      where: { id_user: actor.id, is_read: false },
    }),
    courseIds.length === 0
      ? Promise.resolve([])
      : prisma.tugas.findMany({
          where: {
            task_type: 'academic',
            id_mata_kuliah: { in: courseIds },
          },
          orderBy: [{ created_at: 'desc' }, { id_tugas: 'desc' }],
          take: 5,
          include: {
            mataKuliah: {
              select: { kode_mata_kuliah: true, nama_mata_kuliah: true },
            },
            prioritas: { select: { nama_prioritas: true } },
          },
        }),
  ]);

  const summary: DashboardSummaryCard[] = [
    {
      label: 'Mata Kuliah Diampu',
      value: courseIds.length,
      hint: 'Mata kuliah aktif',
      icon: 'bi-journals',
    },
    {
      label: 'Tugas Akademik Terbuka',
      value: openAcademicCount,
      hint: 'Masih menerima progres',
      icon: 'bi-clipboard-check',
    },
    {
      label: 'Progres Belum Selesai',
      value: unfinishedProgressCount,
      hint: 'Seluruh tugas di mata kuliah diampu',
      icon: 'bi-hourglass-split',
    },
  ];

  return {
    summary,
    unreadNotificationCount,
    itemsTitle: 'Tugas Akademik Terbaru',
    items: latestTasks,
  };
}

/**
 * Mengambil ringkasan dashboard administrasi untuk Admin (`AD-01`).
 */
export async function getAdminDashboardData(actor: AuthenticatedUser) {
  if (!actor.isActive || actor.role !== 'admin') {
    throw new ForbiddenError('Hanya Admin aktif yang dapat mengakses dashboard ini.');
  }

  const [
    activeStudents,
    activeLecturers,
    activeCourses,
    activeEnrollments,
    unreadNotificationCount,
    latestOpenAcademicTasks,
  ] = await Promise.all([
    prisma.mahasiswa.count({ where: { is_archived: false } }),
    prisma.guruDosen.count({ where: { is_archived: false } }),
    prisma.mataKuliah.count({ where: { is_archived: false } }),
    prisma.enrollment.count({ where: { status: 'Terdaftar' } }),
    prisma.notifikasi.count({
      where: { id_user: actor.id, is_read: false },
    }),
    prisma.tugas.findMany({
      where: {
        task_type: 'academic',
        is_closed: false,
        is_archived: false,
      },
      orderBy: [{ created_at: 'desc' }, { id_tugas: 'desc' }],
      take: 5,
      include: {
        mataKuliah: {
          select: { kode_mata_kuliah: true, nama_mata_kuliah: true },
        },
        prioritas: { select: { nama_prioritas: true } },
      },
    }),
  ]);

  const summary: DashboardSummaryCard[] = [
    {
      label: 'Mahasiswa Aktif',
      value: activeStudents,
      hint: 'Tidak diarsipkan',
      icon: 'bi-people',
    },
    {
      label: 'Guru / Dosen Aktif',
      value: activeLecturers,
      hint: 'Tidak diarsipkan',
      icon: 'bi-person-badge',
    },
    {
      label: 'Mata Kuliah Aktif',
      value: activeCourses,
      hint: 'Tidak diarsipkan',
      icon: 'bi-journals',
    },
    {
      label: 'Enrollment Terdaftar',
      value: activeEnrollments,
      hint: 'Seluruh periode',
      icon: 'bi-card-checklist',
    },
  ];

  return {
    summary,
    unreadNotificationCount,
    itemsTitle: 'Tugas Akademik Terbuka Terbaru',
    items: latestOpenAcademicTasks,
  };
}
