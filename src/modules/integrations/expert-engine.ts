import { formatJakartaDate } from '@/lib/timezone';
import type { PublicHolidayItem } from '@/modules/integrations/schemas';

export type UrgencyLevel = 'KRITIS' | 'TINGGI' | 'SEDANG' | 'RENDAH';

export interface ExpertRuleTrace {
  code: string;
  weight: number;
  explanation: string;
}

export interface ExpertTaskInput {
  idTugas: string;
  taskType: 'personal' | 'academic';
  judulTugas: string;
  deadline: Date;
  priorityName: string;
  statusName: string;
  courseId: string | null;
  courseCode: string | null;
  courseName: string | null;
}

export interface ExpertStudyPlanInput {
  courseId: string | null;
  waktuMulai: Date;
}

export interface StudyRecommendationItem {
  idTugas: string;
  taskType: 'personal' | 'academic';
  judulTugas: string;
  courseCode: string | null;
  courseName: string | null;
  priorityName: string;
  statusName: string;
  deadlineIso: string;
  deadlineDateWib: string;
  daysUntilDeadline: number;
  urgencyScore: number;
  level: UrgencyLevel;
  recommendedDurationMinutes: 120 | 90 | 60 | 30;
  isHolidayOrWeekendDeadline: boolean;
  holidayName: string | null;
  suggestedDateWib: string;
  triggeredRules: ExpertRuleTrace[];
}

export const EXPERT_RULES_REFERENCE = [
  { code: 'R1_OVERDUE_OR_TODAY', weight: 45, description: 'Deadline sudah lewat atau jatuh hari ini (WIB).' },
  { code: 'R2_DEADLINE_URGENCY', weight: 30, description: 'Deadline dalam 1–3 hari (+30) atau 4–7 hari (+15).' },
  { code: 'R3_ACADEMIC_WEIGHT', weight: 15, description: 'Tugas akademik mata kuliah memiliki bobot terstruktur (+15).' },
  { code: 'R4_PRIORITY_LEVEL', weight: 20, description: 'Prioritas Tinggi (+20), Sedang (+10), atau Rendah (+5).' },
  { code: 'R5_HOLIDAY_CONFLICT', weight: 12, description: 'Deadline jatuh pada hari libur nasional/akhir pekan; jadwal belajar dimajukan.' },
  { code: 'R6_NO_STUDY_PLAN', weight: 8, description: 'Belum ada aktivitas belajar terencana untuk mata kuliah terkait (+8).' },
] as const;

function parseWibDateParts(dateKey: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateKey.split('-').map(Number);
  return {
    year: y ?? 2026,
    month: m ?? 1,
    day: d ?? 1,
  };
}

function diffWibDays(fromDateKey: string, toDateKey: string): number {
  const a = parseWibDateParts(fromDateKey);
  const b = parseWibDateParts(toDateKey);
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / (24 * 60 * 60 * 1000));
}

function shiftWibDateKey(dateKey: string, deltaDays: number): string {
  const parts = parseWibDateParts(dateKey);
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + deltaDays));
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isWeekendWib(dateKey: string): boolean {
  const parts = parseWibDateParts(dateKey);
  const dayOfWeek = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  return dayOfWeek === 0 || dayOfWeek === 6;
}

function resolveUrgencyLevel(score: number): UrgencyLevel {
  if (score >= 75) return 'KRITIS';
  if (score >= 55) return 'TINGGI';
  if (score >= 35) return 'SEDANG';
  return 'RENDAH';
}

function resolveRecommendedDuration(level: UrgencyLevel): 120 | 90 | 60 | 30 {
  switch (level) {
    case 'KRITIS':
      return 120;
    case 'TINGGI':
      return 90;
    case 'SEDANG':
      return 60;
    case 'RENDAH':
      return 30;
  }
}

function findSuggestedStudyDate(
  todayWib: string,
  deadlineWib: string,
  holidayMap: Map<string, PublicHolidayItem>
): string {
  if (deadlineWib <= todayWib) {
    return todayWib;
  }

  let candidate = shiftWibDateKey(deadlineWib, -1);
  for (let attempt = 0; attempt < 7; attempt += 1) {
    if (candidate < todayWib) {
      return todayWib;
    }
    if (!holidayMap.has(candidate) && !isWeekendWib(candidate)) {
      return candidate;
    }
    candidate = shiftWibDateKey(candidate, -1);
  }
  return todayWib;
}

/**
 * Mesin inferensi Sistem Pakar Forward-Chaining (`R1`–`R6`) yang menggabungkan
 * beban tugas mahasiswa, rencana belajar, dan kalender hari libur nasional.
 */
export function evaluateStudyRecommendations(params: {
  tasks: ExpertTaskInput[];
  plannedActivities: ExpertStudyPlanInput[];
  holidays: PublicHolidayItem[];
  now?: Date;
}): StudyRecommendationItem[] {
  const now = params.now ?? new Date();
  const todayWib = formatJakartaDate(now);
  const holidayMap = new Map(params.holidays.map((h) => [h.date, h]));

  const plannedCourseIds = new Set<string>();
  for (const act of params.plannedActivities) {
    if (act.courseId) {
      plannedCourseIds.add(act.courseId);
    }
  }
  const hasAnyPlannedStudy = params.plannedActivities.length > 0;

  const evaluated = params.tasks.map((task): StudyRecommendationItem => {
    const deadlineDateWib = formatJakartaDate(task.deadline);
    const daysUntilDeadline = diffWibDays(todayWib, deadlineDateWib);
    const triggeredRules: ExpertRuleTrace[] = [];
    let score = 0;

    if (daysUntilDeadline <= 0) {
      score += 45;
      triggeredRules.push({
        code: 'R1_OVERDUE_OR_TODAY',
        weight: 45,
        explanation:
          daysUntilDeadline < 0
            ? `Tenggat telah lewat ${Math.abs(daysUntilDeadline)} hari.`
            : 'Tenggat jatuh hari ini (WIB).',
      });
    } else if (daysUntilDeadline <= 3) {
      score += 30;
      triggeredRules.push({
        code: 'R2_DEADLINE_URGENCY',
        weight: 30,
        explanation: `Tenggat tinggal ${daysUntilDeadline} hari lagi.`,
      });
    } else if (daysUntilDeadline <= 7) {
      score += 15;
      triggeredRules.push({
        code: 'R2_DEADLINE_URGENCY',
        weight: 15,
        explanation: `Tenggat berada dalam rentang ${daysUntilDeadline} hari ke depan.`,
      });
    }

    if (task.taskType === 'academic') {
      score += 15;
      triggeredRules.push({
        code: 'R3_ACADEMIC_WEIGHT',
        weight: 15,
        explanation: 'Tugas akademik mata kuliah memiliki prioritas penilaian resmi.',
      });
    }

    const priorityLower = task.priorityName.toLowerCase();
    if (priorityLower === 'tinggi') {
      score += 20;
      triggeredRules.push({
        code: 'R4_PRIORITY_LEVEL',
        weight: 20,
        explanation: 'Prioritas tugas tercatat Tinggi.',
      });
    } else if (priorityLower === 'sedang') {
      score += 10;
      triggeredRules.push({
        code: 'R4_PRIORITY_LEVEL',
        weight: 10,
        explanation: 'Prioritas tugas tercatat Sedang.',
      });
    } else {
      score += 5;
      triggeredRules.push({
        code: 'R4_PRIORITY_LEVEL',
        weight: 5,
        explanation: 'Prioritas tugas tercatat Rendah.',
      });
    }

    const holiday = holidayMap.get(deadlineDateWib) ?? null;
    const weekend = isWeekendWib(deadlineDateWib);
    const isHolidayOrWeekendDeadline = Boolean(holiday) || weekend;
    if (isHolidayOrWeekendDeadline) {
      score += 12;
      triggeredRules.push({
        code: 'R5_HOLIDAY_CONFLICT',
        weight: 12,
        explanation: holiday
          ? `Tenggat bertepatan dengan hari libur nasional (${holiday.localName}).`
          : 'Tenggat jatuh pada akhir pekan (Sabtu/Minggu).',
      });
    }

    const hasCoursePlan = task.courseId ? plannedCourseIds.has(task.courseId) : hasAnyPlannedStudy;
    if (!hasCoursePlan) {
      score += 8;
      triggeredRules.push({
        code: 'R6_NO_STUDY_PLAN',
        weight: 8,
        explanation: task.courseCode
          ? `Belum ada sesi belajar berstatus Direncanakan untuk ${task.courseCode}.`
          : 'Belum ada sesi belajar berstatus Direncanakan.',
      });
    }

    const urgencyScore = Math.min(100, Math.max(0, score));
    const level = resolveUrgencyLevel(urgencyScore);
    const recommendedDurationMinutes = resolveRecommendedDuration(level);
    const suggestedDateWib = findSuggestedStudyDate(todayWib, deadlineDateWib, holidayMap);

    return {
      idTugas: task.idTugas,
      taskType: task.taskType,
      judulTugas: task.judulTugas,
      courseCode: task.courseCode,
      courseName: task.courseName,
      priorityName: task.priorityName,
      statusName: task.statusName,
      deadlineIso: task.deadline.toISOString(),
      deadlineDateWib,
      daysUntilDeadline,
      urgencyScore,
      level,
      recommendedDurationMinutes,
      isHolidayOrWeekendDeadline,
      holidayName: holiday?.localName ?? null,
      suggestedDateWib,
      triggeredRules,
    };
  });

  return evaluated.sort((a, b) => {
    if (b.urgencyScore !== a.urgencyScore) {
      return b.urgencyScore - a.urgencyScore;
    }
    return a.deadlineIso.localeCompare(b.deadlineIso);
  });
}

