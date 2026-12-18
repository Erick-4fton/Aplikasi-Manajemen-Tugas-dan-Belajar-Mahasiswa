import { z } from 'zod';

const serverEnvSchema = z.object({
  APP_NAME: z.string().min(1).default('Manajemen Tugas Mahasiswa'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_URL: z.string().url().default('http://localhost:3000'),
  TZ: z.string().min(1).default('Asia/Jakarta'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL wajib diisi'),
  REDIS_URL: z.string().min(1, 'REDIS_URL wajib diisi'),
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET minimal 32 karakter'),
  BETTER_AUTH_URL: z.string().url().default('http://localhost:3000'),
  SESSION_LIFETIME_SECONDS: z.coerce.number().int().positive().default(7200),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

/**
 * Memvalidasi konfigurasi environment server secara terpusat.
 * Hanya boleh dipanggil di runtime server (Node.js).
 */
export function getServerEnv(): ServerEnv {
  if (cachedEnv !== null) {
    return cachedEnv;
  }

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Konfigurasi environment server tidak valid: ${details}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

