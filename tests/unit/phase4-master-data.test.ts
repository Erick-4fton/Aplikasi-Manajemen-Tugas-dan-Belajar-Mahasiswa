import { describe, expect, it } from 'vitest';
import { bigIntIdInputSchema } from '@/lib/schemas';
import {
  createLecturerSchema,
  updateAccountNameSchema,
} from '@/modules/accounts/schemas';
import {
  createCourseSchema,
  updateAdminCourseSchema,
  updateAssignedCourseSchema,
} from '@/modules/courses/schemas';
import {
  canTransitionEnrollmentStatus,
  createEnrollmentSchema,
} from '@/modules/enrollments/schemas';

describe('Phase 4 Master Data & Enrollment Schemas', () => {
  it('validates BigInt ID inputs safely without precision loss', () => {
    expect(bigIntIdInputSchema.parse('9007199254740993')).toBe(
      BigInt('9007199254740993')
    );
    expect(bigIntIdInputSchema.parse(42)).toBe(BigInt(42));
    expect(() => bigIntIdInputSchema.parse('0')).toThrow();
    expect(() => bigIntIdInputSchema.parse('-5')).toThrow();
    expect(() => bigIntIdInputSchema.parse('abc')).toThrow();
  });

  it('enforces REC-11: strips username, npm, and nip_guru from updateAccountNameSchema', () => {
    const parsed = updateAccountNameSchema.parse({
      nama_lengkap: '  Budi Santoso  ',
      username: 'hacked_user',
      npm: '99999999',
      nip_guru: '11111111',
    });

    expect(parsed).toEqual({ nama_lengkap: 'Budi Santoso' });
    expect('username' in parsed).toBe(false);
    expect('npm' in parsed).toBe(false);
    expect('nip_guru' in parsed).toBe(false);

    expect(() => updateAccountNameSchema.parse({ nama_lengkap: '   ' })).toThrow();
    expect(() =>
      updateAccountNameSchema.parse({ nama_lengkap: 'a'.repeat(101) })
    ).toThrow();
  });

  it('validates createLecturerSchema username and field limits', () => {
    const valid = createLecturerSchema.parse({
      nama_lengkap: 'Dr. Siti Aminah',
      nip_guru: '198701012015042001',
      username: 'siti.aminah',
    });
    expect(valid.username).toBe('siti.aminah');

    expect(() =>
      createLecturerSchema.parse({
        nama_lengkap: 'Dr. Test',
        nip_guru: '123',
        username: 'bad user with spaces',
      })
    ).toThrow();
  });

  it('validates course schemas including row_version and assigned-course restriction', () => {
    const created = createCourseSchema.parse({
      kode_mata_kuliah: 'IF301',
      nama_mata_kuliah: 'Rekayasa Perangkat Lunak',
      guru_dosen_id: '15',
    });
    expect(created.guru_dosen_id).toBe(BigInt(15));

    const adminUpdate = updateAdminCourseSchema.parse({
      kode_mata_kuliah: 'IF301',
      nama_mata_kuliah: 'RPL Lanjut',
      guru_dosen_id: '15',
      row_version: '2',
    });
    expect(adminUpdate.row_version).toBe(2);

    const lecturerUpdate = updateAssignedCourseSchema.parse({
      nama_mata_kuliah: 'Nama Baru Dosen',
      kode_mata_kuliah: 'HACKED',
      guru_dosen_id: '999',
      row_version: 3,
    });
    expect(lecturerUpdate).toEqual({
      nama_mata_kuliah: 'Nama Baru Dosen',
      row_version: 3,
    });
    expect('kode_mata_kuliah' in lecturerUpdate).toBe(false);
    expect('guru_dosen_id' in lecturerUpdate).toBe(false);

    expect(() =>
      updateAssignedCourseSchema.parse({ nama_mata_kuliah: 'Valid', row_version: 0 })
    ).toThrow();
  });

  it('validates enrollment tahun_akademik format and REC-04 transition matrix', () => {
    const validEnrollment = createEnrollmentSchema.parse({
      id_mahasiswa: '1',
      id_mata_kuliah: '2',
      tahun_akademik: '2025/2026',
      semester: 'Ganjil',
    });
    expect(validEnrollment.id_mahasiswa).toBe(BigInt(1));
    expect(validEnrollment.id_mata_kuliah).toBe(BigInt(2));

    expect(() =>
      createEnrollmentSchema.parse({
        id_mahasiswa: '1',
        id_mata_kuliah: '2',
        tahun_akademik: '2025-2026',
        semester: 'Ganjil',
      })
    ).toThrow();

    expect(canTransitionEnrollmentStatus('Terdaftar', 'Dibatalkan')).toBe(true);
    expect(canTransitionEnrollmentStatus('Terdaftar', 'Selesai')).toBe(true);
    expect(canTransitionEnrollmentStatus('Terdaftar', 'Terdaftar')).toBe(false);
    expect(canTransitionEnrollmentStatus('Terdaftar', 'Ditolak')).toBe(false);
    expect(canTransitionEnrollmentStatus('Dibatalkan', 'Terdaftar')).toBe(false);
    expect(canTransitionEnrollmentStatus('Selesai', 'Dibatalkan')).toBe(false);
    expect(canTransitionEnrollmentStatus('Ditolak', 'Terdaftar')).toBe(false);
  });
});

