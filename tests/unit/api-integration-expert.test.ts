import { describe, expect, it } from 'vitest';
import { evaluateStudyRecommendations } from '@/modules/integrations/expert-engine';
import {
  holidayQuerySchema,
  studyRecommendationsQuerySchema,
} from '@/modules/integrations/schemas';

describe('API Integration Schemas & Expert System Engine', () => {
  it('validates holiday and study recommendation query bounds', () => {
    const validHoliday = holidayQuerySchema.parse({ year: '2026', refresh: 'true' });
    expect(validHoliday.year).toBe(2026);
    expect(validHoliday.refresh).toBe(true);

    expect(() => holidayQuerySchema.parse({ year: '1800' })).toThrow();
    expect(() => studyRecommendationsQuerySchema.parse({ days: '90' })).toThrow();
  });

  it('triggers R1..R6 forward-chaining rules and shifts study date away from public holidays', () => {
    const now = new Date('2026-12-23T03:00:00.000Z'); // 2026-12-23 10:00 WIB
    const results = evaluateStudyRecommendations({
      now,
      holidays: [
        {
          date: '2026-12-25',
          localName: 'Hari Raya Natal',
          name: 'Christmas Day',
          countryCode: 'ID',
          global: true,
          types: ['Public'],
        },
        {
          date: '2026-12-24',
          localName: 'Cuti Bersama Natal',
          name: 'Christmas Eve',
          countryCode: 'ID',
          global: true,
          types: ['Public'],
        },
      ],
      plannedActivities: [],
      tasks: [
        {
          idTugas: '10',
          taskType: 'academic',
          judulTugas: 'Proyek Integrasi API',
          deadline: new Date('2026-12-25T10:00:00.000Z'), // 2026-12-25 (Libur Nasional)
          priorityName: 'Tinggi',
          statusName: 'Belum Dikerjakan',
          courseId: '1',
          courseCode: 'IF301',
          courseName: 'Pemrograman Web',
        },
        {
          idTugas: '11',
          taskType: 'personal',
          judulTugas: 'Baca Artikel Ringan',
          deadline: new Date('2026-12-30T10:00:00.000Z'),
          priorityName: 'Rendah',
          statusName: 'Belum Dikerjakan',
          courseId: null,
          courseCode: null,
          courseName: null,
        },
      ],
    });

    expect(results).toHaveLength(2);
    const critical = results[0]!;
    expect(critical.idTugas).toBe('10');
    expect(critical.level).toBe('KRITIS');
    expect(critical.urgencyScore).toBe(85); // R2(30) + R3(15) + R4(20) + R5(12) + R6(8)
    expect(critical.isHolidayOrWeekendDeadline).toBe(true);
    expect(critical.holidayName).toBe('Hari Raya Natal');
    expect(critical.suggestedDateWib).toBe('2026-12-23'); // Mundur sebelum 24 & 25 Des
    expect(critical.recommendedDurationMinutes).toBe(120);
    expect(critical.triggeredRules.map((r) => r.code)).toEqual([
      'R2_DEADLINE_URGENCY',
      'R3_ACADEMIC_WEIGHT',
      'R4_PRIORITY_LEVEL',
      'R5_HOLIDAY_CONFLICT',
      'R6_NO_STUDY_PLAN',
    ]);

    const lower = results[1]!;
    expect(lower.idTugas).toBe('11');
    expect(lower.urgencyScore).toBeLessThan(critical.urgencyScore);
  });

  it('triggers R1_OVERDUE_OR_TODAY when deadline has already passed', () => {
    const now = new Date('2026-12-10T05:00:00.000Z');
    const [item] = evaluateStudyRecommendations({
      now,
      holidays: [],
      plannedActivities: [{ courseId: '1', waktuMulai: new Date('2026-12-10T12:00:00.000Z') }],
      tasks: [
        {
          idTugas: '99',
          taskType: 'academic',
          judulTugas: 'Tugas Terlambat',
          deadline: new Date('2026-12-08T10:00:00.000Z'),
          priorityName: 'Sedang',
          statusName: 'Sedang Dikerjakan',
          courseId: '1',
          courseCode: 'IF301',
          courseName: 'Pemrograman Web',
        },
      ],
    });

    expect(item?.triggeredRules.some((r) => r.code === 'R1_OVERDUE_OR_TODAY')).toBe(true);
    expect(item?.suggestedDateWib).toBe('2026-12-10');
  });
});

