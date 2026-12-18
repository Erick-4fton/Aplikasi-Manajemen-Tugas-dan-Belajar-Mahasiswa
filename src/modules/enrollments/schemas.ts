import { z } from 'zod';
import type { EnrollmentStatus } from '@/generated/prisma/client';
import { bigIntIdInputSchema } from '@/lib/schemas';

export const ENROLLMENT_STATUSES = ['Terdaftar', 'Ditolak', 'Dibatalkan', 'Selesai'] as const;
export const SEMESTERS = ['Ganjil', 'Genap'] as const;

/**
 * `REC-04`: Hanya enrollment aktif (`Terdaftar`) yang boleh dibatalkan atau diselesaikan.
 * Reaktivasi dilakukan lewat endpoint pembuatan enrollment periode sama, bukan transisi langsung.
 */
export function canTransitionEnrollmentStatus(
  current: EnrollmentStatus,
  target: EnrollmentStatus
): boolean {
  if (current !== 'Terdaftar') {
    return false;
  }
  return target === 'Dibatalkan' || target === 'Selesai';
}

export const enrollmentQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).optional().default(''),
  status: z.enum(['all', ...ENROLLMENT_STATUSES]).optional().default('all'),
  semester: z.enum(['all', ...SEMESTERS]).optional().default('all'),
  tahun_akademik: z.string().trim().max(9).optional().default(''),
});

export const createEnrollmentSchema = z.object({
  id_mahasiswa: bigIntIdInputSchema,
  id_mata_kuliah: bigIntIdInputSchema,
  tahun_akademik: z
    .string()
    .trim()
    .regex(/^\d{4}\/\d{4}$/, 'Format tahun akademik harus YYYY/YYYY, contoh 2025/2026.'),
  semester: z.enum(SEMESTERS, { message: 'Semester harus Ganjil atau Genap.' }),
});

export const updateEnrollmentStatusSchema = z.object({
  status: z.enum(ENROLLMENT_STATUSES, { message: 'Status enrollment tidak valid.' }),
});

export type EnrollmentQueryInput = z.infer<typeof enrollmentQuerySchema>;
export type CreateEnrollmentInput = z.infer<typeof createEnrollmentSchema>;
export type UpdateEnrollmentStatusInput = z.infer<typeof updateEnrollmentStatusSchema>;

