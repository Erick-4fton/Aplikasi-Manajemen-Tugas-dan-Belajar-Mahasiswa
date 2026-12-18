import { z } from 'zod';
import { bigIntIdInputSchema } from '@/lib/schemas';

export const courseQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).optional().default(''),
  archived: z.enum(['all', 'active', 'archived']).optional().default('all'),
  guru_dosen_id: z.string().trim().optional().default(''),
});

export const createCourseSchema = z.object({
  kode_mata_kuliah: z
    .string()
    .trim()
    .min(1, 'Kode mata kuliah wajib diisi.')
    .max(20, 'Kode mata kuliah maksimal 20 karakter.'),
  nama_mata_kuliah: z
    .string()
    .trim()
    .min(1, 'Nama mata kuliah wajib diisi.')
    .max(100, 'Nama mata kuliah maksimal 100 karakter.'),
  guru_dosen_id: bigIntIdInputSchema,
});

export const updateAdminCourseSchema = z.object({
  kode_mata_kuliah: z
    .string()
    .trim()
    .min(1, 'Kode mata kuliah wajib diisi.')
    .max(20, 'Kode mata kuliah maksimal 20 karakter.'),
  nama_mata_kuliah: z
    .string()
    .trim()
    .min(1, 'Nama mata kuliah wajib diisi.')
    .max(100, 'Nama mata kuliah maksimal 100 karakter.'),
  guru_dosen_id: bigIntIdInputSchema,
  row_version: z.coerce
    .number()
    .int('Versi data harus berupa bilangan bulat.')
    .min(1, 'Versi data tidak valid.'),
});

export const updateAssignedCourseSchema = z.object({
  nama_mata_kuliah: z
    .string()
    .trim()
    .min(1, 'Nama mata kuliah wajib diisi.')
    .max(100, 'Nama mata kuliah maksimal 100 karakter.'),
  row_version: z.coerce
    .number()
    .int('Versi data harus berupa bilangan bulat.')
    .min(1, 'Versi data tidak valid.'),
});

export type CourseQueryInput = z.infer<typeof courseQuerySchema>;
export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type UpdateAdminCourseInput = z.infer<typeof updateAdminCourseSchema>;
export type UpdateAssignedCourseInput = z.infer<typeof updateAssignedCourseSchema>;

