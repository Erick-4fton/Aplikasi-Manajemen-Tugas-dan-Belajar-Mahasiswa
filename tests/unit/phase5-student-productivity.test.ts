import { describe, expect, it } from 'vitest';
import { dateTimeInputSchema, optionalBigIntIdInputSchema } from '@/lib/schemas';
import {
  createPersonalTaskSchema,
  updatePersonalTaskSchema,
} from '@/modules/personal-tasks/schemas';
import {
  createStudyActivitySchema,
  updateStudyActivitySchema,
} from '@/modules/study-activities/schemas';

describe('Phase 5 Personal Tasks & Study Activities Schemas', () => {
  it('handles optionalBigIntIdInputSchema and dateTimeInputSchema boundaries', () => {
    expect(optionalBigIntIdInputSchema.parse(undefined)).toBeNull();
    expect(optionalBigIntIdInputSchema.parse(null)).toBeNull();
    expect(optionalBigIntIdInputSchema.parse('   ')).toBeNull();
    expect(optionalBigIntIdInputSchema.parse('42')).toBe(BigInt(42));
    expect(() => optionalBigIntIdInputSchema.parse('0')).toThrow();

    const parsedDate = dateTimeInputSchema.parse('2026-12-05T10:30:00+07:00');
    expect(parsedDate).toBeInstanceOf(Date);
    expect(() => dateTimeInputSchema.parse('')).toThrow();
    expect(() => dateTimeInputSchema.parse('not-a-date')).toThrow();
  });

  it('validates createPersonalTaskSchema & updatePersonalTaskSchema with optional course (T-TASK-03)', () => {
    const withoutCourse = createPersonalTaskSchema.parse({
      judul_tugas: '  Review Catatan Kuliah  ',
      deskripsi: '  ',
      deadline: '2026-12-10T18:00:00+07:00',
    });
    expect(withoutCourse.judul_tugas).toBe('Review Catatan Kuliah');
    expect(withoutCourse.deskripsi).toBeNull();
    expect(withoutCourse.id_mata_kuliah).toBeNull();
    expect(withoutCourse.id_prioritas).toBeNull();
    expect(withoutCourse.id_status).toBeNull();

    const updated = updatePersonalTaskSchema.parse({
      judul_tugas: 'Review Catatan Bab 4',
      deadline: '2026-12-12T09:00:00+07:00',
      id_prioritas: '2',
      id_status: '3',
      id_mata_kuliah: '5',
      row_version: '2',
    });
    expect(updated.row_version).toBe(2);
    expect(updated.id_mata_kuliah).toBe(BigInt(5));

    expect(() =>
      updatePersonalTaskSchema.parse({
        judul_tugas: 'Invalid',
        deadline: '2026-12-12T09:00:00+07:00',
        row_version: 0,
      })
    ).toThrow();
  });

  it('enforces durasi_menit > 0 on StudyActivity schemas (T-STUDY-01, T-STUDY-02)', () => {
    const valid = createStudyActivitySchema.parse({
      judul_aktivitas: 'Latihan Soal Basis Data',
      materi_belajar: 'Normalisasi 3NF & BCNF',
      waktu_mulai: '2026-12-06T14:00:00+07:00',
      durasi_menit: 90,
    });
    expect(valid.durasi_menit).toBe(90);
    expect(valid.id_mata_kuliah).toBeNull();

    expect(() =>
      createStudyActivitySchema.parse({
        judul_aktivitas: 'Durasi Nol',
        waktu_mulai: '2026-12-06T14:00:00+07:00',
        durasi_menit: 0,
      })
    ).toThrow();

    expect(() =>
      createStudyActivitySchema.parse({
        judul_aktivitas: 'Durasi Negatif',
        waktu_mulai: '2026-12-06T14:00:00+07:00',
        durasi_menit: -15,
      })
    ).toThrow();

    const updated = updateStudyActivitySchema.parse({
      judul_aktivitas: 'Latihan Soal Revisi',
      waktu_mulai: '2026-12-06T15:00:00+07:00',
      durasi_menit: 45,
      row_version: 3,
    });
    expect(updated.row_version).toBe(3);
  });
});

