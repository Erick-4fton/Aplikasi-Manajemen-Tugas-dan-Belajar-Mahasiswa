import { z } from 'zod';

export const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, 'Username wajib diisi.')
    .max(50, 'Username maksimal 50 karakter.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

export const registerSchema = z
  .object({
    npm: z
      .string()
      .trim()
      .min(1, 'NPM wajib diisi.')
      .max(20, 'NPM maksimal 20 karakter.'),
    nama_lengkap: z
      .string()
      .trim()
      .min(1, 'Nama lengkap wajib diisi.')
      .max(100, 'Nama lengkap maksimal 100 karakter.'),
    username: z
      .string()
      .trim()
      .min(3, 'Username minimal 3 karakter.')
      .max(50, 'Username maksimal 50 karakter.')
      .regex(
        /^[a-zA-Z0-9_.]+$/,
        'Username hanya boleh berisi huruf, angka, titik, dan underscore.'
      ),
    password: z.string().min(8, 'Password minimal 8 karakter.'),
    password_confirmation: z
      .string()
      .min(1, 'Konfirmasi password wajib diisi.'),
  })
  .refine((data) => data.password === data.password_confirmation, {
    path: ['password_confirmation'],
    message: 'Konfirmasi password tidak cocok.',
  });

export const updatePasswordSchema = z
  .object({
    current_password: z.string().min(1, 'Password saat ini wajib diisi.'),
    password: z.string().min(8, 'Password baru minimal 8 karakter.'),
    password_confirmation: z
      .string()
      .min(1, 'Konfirmasi password baru wajib diisi.'),
  })
  .refine((data) => data.password === data.password_confirmation, {
    path: ['password_confirmation'],
    message: 'Konfirmasi password baru tidak cocok.',
  });

export const appearanceSchema = z.object({
  theme: z.enum(['light', 'dark']),
});

export const jwtRefreshSchema = z.object({
  refreshToken: z.string().trim().min(1, 'Refresh token wajib diisi.'),
});

export const jwtLogoutSchema = z.object({
  refreshToken: z.string().trim().min(1).optional(),
});

export const createAdminCliSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username admin minimal 3 karakter.')
    .max(50, 'Username admin maksimal 50 karakter.')
    .regex(
      /^[a-zA-Z0-9_.]+$/,
      'Username hanya boleh berisi huruf, angka, titik, dan underscore.'
    ),
  password: z.string().min(8, 'Password admin minimal 8 karakter.'),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>;
export type AppearanceInput = z.infer<typeof appearanceSchema>;
export type CreateAdminCliInput = z.infer<typeof createAdminCliSchema>;
export type JwtRefreshInput = z.infer<typeof jwtRefreshSchema>;
export type JwtLogoutInput = z.infer<typeof jwtLogoutSchema>;

