import { describe, expect, it } from 'vitest';
import {
  academicTaskFilterSchema,
  correctAcademicProgressSchema,
  createAcademicTaskSchema,
  monitoringQuerySchema,
  updateAcademicProgressSchema,
  updateAcademicTaskSchema,
} from '@/modules/academic-tasks/schemas';

describe('Phase 6 Academic Tasks & Progress Schemas', () => {
  it('validates createAcademicTaskSchema and updateAcademicTaskSchema', () => {
    const created = createAcademicTaskSchema.parse({
      id_mata_kuliah: '10',
      judul_tugas: '  Proyek Akhir Basis Data  ',
      deskripsi: '   ',
      deadline: '2026-12-20T23:59:00+07:00',
    });

    expect(created.id_mata_kuliah).toBe(BigInt(10));
    expect(created.id_prioritas).toBeNull();
    expect(created.judul_tugas).toBe('Proyek Akhir Basis Data');
    expect(created.deskripsi).toBeNull();
    expect(created.deadline).toBeInstanceOf(Date);

    const updated = updateAcademicTaskSchema.parse({
      id_prioritas: '3',
      judul_tugas: 'Proyek Akhir Basis Data (Revisi)',
      deskripsi: 'Kumpulkan ERD dan SQL',
      deadline: '2026-12-22T23:59:00+07:00',
      row_version: '2',
    });
    expect(updated.row_version).toBe(2);
    expect(updated.id_prioritas).toBe(BigInt(3));

    expect(() =>
      updateAcademicTaskSchema.parse({
        judul_tugas: 'Tanpa Versi',
        deadline: '2026-12-22T23:59:00+07:00',
        row_version: 0,
      })
    ).toThrow();
  });

  it('validates updateAcademicProgressSchema and correctAcademicProgressSchema', () => {
    const studentProgress = updateAcademicProgressSchema.parse({
      id_status: '2',
      row_version: 1,
    });
    expect(studentProgress.id_status).toBe(BigInt(2));
    expect(studentProgress.row_version).toBe(1);

    const lecturerCorrection = correctAcademicProgressSchema.parse({
      id_status: '3',
      row_version: '4',
    });
    expect(lecturerCorrection.id_status).toBe(BigInt(3));
    expect(lecturerCorrection.row_version).toBe(4);

    expect(() =>
      updateAcademicProgressSchema.parse({ id_status: '0', row_version: 1 })
    ).toThrow();
    expect(() =>
      correctAcademicProgressSchema.parse({ id_status: '2', row_version: 0 })
    ).toThrow();
  });

  it('validates academicTaskFilterSchema and monitoringQuerySchema defaults', () => {
    const filter = academicTaskFilterSchema.parse({});
    expect(filter).toEqual({
      page: 1,
      limit: 15,
      search: '',
      id_mata_kuliah: '',
      status: 'all',
    });

    const monitoring = monitoringQuerySchema.parse({
      page: '2',
      limit: '25',
      status: 'closed',
      search: 'UTS',
    });
    expect(monitoring.page).toBe(2);
    expect(monitoring.limit).toBe(25);
    expect(monitoring.status).toBe('closed');
  });
});

