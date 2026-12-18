import { z } from 'zod';

export const accountQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).optional().default(''),
  archived: z.enum(['all', 'active', 'archived']).optional().default('all'),
  active: z.enum(['all', 'active', 'inactive']).optional().default('all'),
});

export const updateAccountNameSchema = z.object({
  nama_lengkap: z
    .string()
    .trim()
    .min(1, 'Nama lengkap wajib diisi.')
    .max(100, 'Nama lengkap maksimal 100 karakter.'),
});

export const updateAccountStatusSchema = z.object({
  is_active: z.boolean({ message: 'Status aktif akun wajib berupa boolean.' }),
});

export const createLecturerSchema = z.object({
  nama_lengkap: z
    .string()
    .trim()
    .min(1, 'Nama lengkap wajib diisi.')
    .max(100, 'Nama lengkap maksimal 100 karakter.'),
  nip_guru: z
    .string()
    .trim()
    .min(1, 'NIP wajib diisi.')
    .max(30, 'NIP maksimal 30 karakter.'),
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter.')
    .max(50, 'Username maksimal 50 karakter.')
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      'Username hanya boleh berisi huruf, angka, titik, underscore, atau tanda hubung.'
    ),
});

export type AccountQueryInput = z.infer<typeof accountQuerySchema>;
export type UpdateAccountNameInput = z.infer<typeof updateAccountNameSchema>;
export type UpdateAccountStatusInput = z.infer<typeof updateAccountStatusSchema>;
export type CreateLecturerInput = z.infer<typeof createLecturerSchema>;

