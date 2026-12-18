import { z } from 'zod';
import { dateTimeInputSchema, optionalBigIntIdInputSchema } from '@/lib/schemas';

export const studyFilterSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).optional().default(''),
  id_status_belajar: z.string().trim().optional().default(''),
});

export const studyHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).optional().default(''),
});

const studyActivityFields = {
  judul_aktivitas: z
    .string()
    .trim()
    .min(1, 'Judul aktivitas wajib diisi.')
    .max(150, 'Judul aktivitas maksimal 150 karakter.'),
  materi_belajar: z
    .string()
    .trim()
    .max(2000, 'Materi belajar maksimal 2000 karakter.')
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  waktu_mulai: dateTimeInputSchema,
  durasi_menit: z.coerce
    .number()
    .int('Durasi harus berupa bilangan bulat.')
    .min(1, 'Durasi harus lebih besar dari nol menit.')
    .max(65535, 'Durasi maksimal 65535 menit.'),
  id_status_belajar: optionalBigIntIdInputSchema,
  id_mata_kuliah: optionalBigIntIdInputSchema,
};

export const createStudyActivitySchema = z.object(studyActivityFields);

export const updateStudyActivitySchema = z.object({
  ...studyActivityFields,
  row_version: z.coerce
    .number()
    .int('Versi data harus bilangan bulat.')
    .min(1, 'Versi data tidak valid.'),
});

export type StudyFilterInput = z.infer<typeof studyFilterSchema>;
export type StudyHistoryQueryInput = z.infer<typeof studyHistoryQuerySchema>;
export type CreateStudyActivityInput = z.infer<typeof createStudyActivitySchema>;
export type UpdateStudyActivityInput = z.infer<typeof updateStudyActivitySchema>;

