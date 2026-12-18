import { ForbiddenError, validateWithZod } from '@/lib/errors';
import { prisma } from '@/lib/prisma';
import { formatJakartaDate } from '@/lib/timezone';
import type { AuthenticatedUser } from '@/modules/auth/types';
import {
  evaluateStudyRecommendations,
  EXPERT_RULES_REFERENCE,
  type ExpertTaskInput,
} from '@/modules/integrations/expert-engine';
import {
  getIndonesianPublicHolidays,
  type GetHolidaysOptions,
} from '@/modules/integrations/holidays';
import {
  studyRecommendationsQuerySchema,
  type PublicHolidayItem,
} from '@/modules/integrations/schemas';

export interface StudyRecommendationsResult {
  generatedAt: string;
  year: number;
  horizonDays: number;
  holidaySyncStatus: 'ok' | 'degraded';
  holidaySyncWarning: string | null;
  holidaySource: 'cache' | 'upstream' | 'unavailable';
  summary: {
    totalActiveTasks: number;
    criticalCount: number;
    highCount: number;
    holidayConflictCount: number;
    plannedStudyCount: number;
  };
  upcomingHolidays: PublicHolidayItem[];
  recommendations: ReturnType<typeof evaluateStudyRecommendations>;
  rulesReference: typeof EXPERT_RULES_REFERENCE;
}

/**
 * Menggabungkan data tugas personal, progres tugas akademik, dan aktivitas belajar
 * milik Mahasiswa dari MySQL dengan kalender hari libur nasional dari API eksternal,
 * lalu memprosesnya melalui mesin Sistem Pakar `R1`–`R6`.
 */
export async function getStudentStudyRecommendations(
  actor: AuthenticatedUser,
  rawQuery: unknown,
  options: GetHolidaysOptions = {}
): Promise<StudyRecommendationsResult> {
  if (actor.role !== 'mahasiswa' || !actor.mahasiswaId) {
    throw new ForbiddenError('Hanya Mahasiswa yang dapat mengakses planner rekomendasi belajar.');
  }

  const query = validateWithZod(studyRecommendationsQuerySchema, rawQuery ?? {});
  const now = new Date();
  const todayWib = formatJakartaDate(now);
  const horizonEnd = new Date(now.getTime() + query.days * 24 * 60 * 60 * 1000);
  const horizonEndWib = formatJakartaDate(horizonEnd);

  const [personalTasks, academicProgresses, plannedActivities] = await Promise.all([
    prisma.tugas.findMany({
      where: {
        id_mahasiswa_pemilik: actor.mahasiswaId,
        task_type: 'personal',
        is_archived: false,
        statusTugas: {
          nama_status: { not: 'Selesai' },
        },
      },
      include: {
        prioritas: { select: { nama_prioritas: true } },
        statusTugas: { select: { nama_status: true } },
        mataKuliah: {
          select: { id_mata_kuliah: true, kode_mata_kuliah: true, nama_mata_kuliah: true },
        },
      },
      orderBy: { deadline: 'asc' },
    }),
    prisma.progresTugasAkademik.findMany({
      where: {
        id_mahasiswa: actor.mahasiswaId,
        statusTugas: {
          nama_status: { not: 'Selesai' },
        },
        tugas: {
          task_type: 'academic',
          is_archived: false,
          is_closed: false,
        },
      },
      include: {
        statusTugas: { select: { nama_status: true } },
        tugas: {
          include: {
            prioritas: { select: { nama_prioritas: true } },
            mataKuliah: {
              select: { id_mata_kuliah: true, kode_mata_kuliah: true, nama_mata_kuliah: true },
            },
          },
        },
      },
    }),
    prisma.aktivitasBelajar.findMany({
      where: {
        id_mahasiswa: actor.mahasiswaId,
        is_archived: false,
        statusBelajar: {
          nama_status: 'Direncanakan',
        },
      },
      select: {
        id_mata_kuliah: true,
        waktu_mulai: true,
      },
    }),
  ]);

  let holidays: PublicHolidayItem[] = [];
  let holidaySyncStatus: 'ok' | 'degraded' = 'ok';
  let holidaySyncWarning: string | null = null;
  let holidaySource: 'cache' | 'upstream' | 'unavailable' = 'unavailable';

  try {
    const holidayResult = await getIndonesianPublicHolidays({ year: query.year }, options);
    holidays = holidayResult.holidays;
    holidaySource = holidayResult.source;
  } catch (error) {
    holidaySyncStatus = 'degraded';
    holidaySyncWarning =
      error instanceof Error
        ? error.message
        : 'API kalender hari libur nasional sedang tidak dapat dijangkau.';
  }

  const expertTasks: ExpertTaskInput[] = [
    ...personalTasks.map((task) => ({
      idTugas: task.id_tugas.toString(),
      taskType: 'personal' as const,
      judulTugas: task.judul_tugas,
      deadline: task.deadline,
      priorityName: task.prioritas.nama_prioritas,
      statusName: task.statusTugas?.nama_status ?? 'Belum Dikerjakan',
      courseId: task.mataKuliah ? task.mataKuliah.id_mata_kuliah.toString() : null,
      courseCode: task.mataKuliah?.kode_mata_kuliah ?? null,
      courseName: task.mataKuliah?.nama_mata_kuliah ?? null,
    })),
    ...academicProgresses.map((prog) => ({
      idTugas: prog.tugas.id_tugas.toString(),
      taskType: 'academic' as const,
      judulTugas: prog.tugas.judul_tugas,
      deadline: prog.tugas.deadline,
      priorityName: prog.tugas.prioritas.nama_prioritas,
      statusName: prog.statusTugas.nama_status,
      courseId: prog.tugas.mataKuliah ? prog.tugas.mataKuliah.id_mata_kuliah.toString() : null,
      courseCode: prog.tugas.mataKuliah?.kode_mata_kuliah ?? null,
      courseName: prog.tugas.mataKuliah?.nama_mata_kuliah ?? null,
    })),
  ];

  const recommendations = evaluateStudyRecommendations({
    tasks: expertTasks,
    plannedActivities: plannedActivities.map((act) => ({
      courseId: act.id_mata_kuliah ? act.id_mata_kuliah.toString() : null,
      waktuMulai: act.waktu_mulai,
    })),
    holidays,
    now,
  });

  const upcomingHolidays = holidays
    .filter((h) => h.date >= todayWib && h.date <= horizonEndWib)
    .slice(0, 10);

  return {
    generatedAt: now.toISOString(),
    year: query.year,
    horizonDays: query.days,
    holidaySyncStatus,
    holidaySyncWarning,
    holidaySource,
    summary: {
      totalActiveTasks: recommendations.length,
      criticalCount: recommendations.filter((r) => r.level === 'KRITIS').length,
      highCount: recommendations.filter((r) => r.level === 'TINGGI').length,
      holidayConflictCount: recommendations.filter((r) => r.isHolidayOrWeekendDeadline).length,
      plannedStudyCount: plannedActivities.length,
    },
    upcomingHolidays,
    recommendations,
    rulesReference: EXPERT_RULES_REFERENCE,
  };
}

