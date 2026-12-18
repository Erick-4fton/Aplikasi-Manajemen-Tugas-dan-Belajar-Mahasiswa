import { z } from 'zod';
import {
  bigIntIdInputSchema,
  dateTimeInputSchema,
  optionalBigIntIdInputSchema,
} from '@/lib/schemas';

export const academicTaskFilterSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).optional().default(''),
  id_mata_kuliah: z.string().trim().optional().default(''),
  status: z.enum(['all', 'open', 'closed']).optional().default('all'),
});

export const monitoringQuerySchema = academicTaskFilterSchema;

export const progressListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional().default(''),
  id_status: z.string().trim().optional().default(''),
});

const academicTaskContentFields = {
  id_prioritas: optionalBigIntIdInputSchema,
  judul_tugas: z
    .string()
    .trim()
    .min(1, 'Judul tugas akademik wajib diisi.')
    .max(150, 'Judul tugas maksimal 150 karakter.'),
  deskripsi: z
    .string()
    .trim()
    .max(2000, 'Deskripsi maksimal 2000 karakter.')
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  deadline: dateTimeInputSchema,
};

export const createAcademicTaskSchema = z.object({
  id_mata_kuliah: bigIntIdInputSchema,
  ...academicTaskContentFields,
});

export const updateAcademicTaskSchema = z.object({
  ...academicTaskContentFields,
  row_version: z.coerce
    .number()
    .int('Versi data harus bilangan bulat.')
    .min(1, 'Versi data tidak valid.'),
});

const progressMutationFields = {
  id_status: bigIntIdInputSchema,
  row_version: z.coerce
    .number()
    .int('Versi data harus bilangan bulat.')
    .min(1, 'Versi data tidak valid.'),
};

export const updateAcademicProgressSchema = z.object(progressMutationFields);
export const correctAcademicProgressSchema = z.object(progressMutationFields);

export type AcademicTaskFilterInput = z.infer<typeof academicTaskFilterSchema>;
export type MonitoringQueryInput = z.infer<typeof monitoringQuerySchema>;
export type ProgressListQueryInput = z.infer<typeof progressListQuerySchema>;
export type CreateAcademicTaskInput = z.infer<typeof createAcademicTaskSchema>;
export type UpdateAcademicTaskInput = z.infer<typeof updateAcademicTaskSchema>;
export type UpdateAcademicProgressInput = z.infer<typeof updateAcademicProgressSchema>;
export type CorrectAcademicProgressInput = z.infer<typeof correctAcademicProgressSchema>;

