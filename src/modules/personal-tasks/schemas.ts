import { z } from 'zod';
import { dateTimeInputSchema, optionalBigIntIdInputSchema } from '@/lib/schemas';

export const taskFilterSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).optional().default(''),
  id_status: z.string().trim().optional().default(''),
  id_prioritas: z.string().trim().optional().default(''),
  type: z.enum(['all', 'personal', 'academic']).optional().default('all'),
});

export const personalTaskHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).optional().default(''),
});

const personalTaskFields = {
  judul_tugas: z
    .string()
    .trim()
    .min(1, 'Judul tugas wajib diisi.')
    .max(150, 'Judul tugas maksimal 150 karakter.'),
  deskripsi: z
    .string()
    .trim()
    .max(2000, 'Deskripsi maksimal 2000 karakter.')
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  deadline: dateTimeInputSchema,
  id_prioritas: optionalBigIntIdInputSchema,
  id_status: optionalBigIntIdInputSchema,
  id_mata_kuliah: optionalBigIntIdInputSchema,
};

export const createPersonalTaskSchema = z.object(personalTaskFields);

export const updatePersonalTaskSchema = z.object({
  ...personalTaskFields,
  row_version: z.coerce
    .number()
    .int('Versi data harus bilangan bulat.')
    .min(1, 'Versi data tidak valid.'),
});

export type TaskFilterInput = z.infer<typeof taskFilterSchema>;
export type PersonalTaskHistoryQueryInput = z.infer<typeof personalTaskHistoryQuerySchema>;
export type CreatePersonalTaskInput = z.infer<typeof createPersonalTaskSchema>;
export type UpdatePersonalTaskInput = z.infer<typeof updatePersonalTaskSchema>;

