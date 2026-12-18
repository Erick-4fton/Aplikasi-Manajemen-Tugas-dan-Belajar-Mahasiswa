import { z } from 'zod';
import { parseBigIntId } from '@/lib/serializer';

/**
 * Skema Zod untuk memvalidasi ID `BIGINT UNSIGNED` dari string/number/bigint menjadi `bigint`.
 */
export const bigIntIdInputSchema = z
  .union([z.string(), z.number(), z.bigint()])
  .transform((value, ctx) => {
    const parsed = parseBigIntId(value);
    if (parsed === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'ID tidak valid.',
      });
      return z.NEVER;
    }
    return parsed;
  });

/**
 * Skema Zod untuk memvalidasi ID `BIGINT UNSIGNED` opsional (`null` atau string kosong -> `null`).
 */
export const optionalBigIntIdInputSchema = z
  .union([z.string(), z.number(), z.bigint()])
  .nullable()
  .optional()
  .transform((value, ctx) => {
    if (value === null || value === undefined) {
      return null;
    }
    if (typeof value === 'string' && value.trim() === '') {
      return null;
    }
    const parsed = parseBigIntId(value);
    if (parsed === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'ID tidak valid.',
      });
      return z.NEVER;
    }
    return parsed;
  });

/**
 * Skema Zod untuk memvalidasi input tanggal/waktu (ISO string atau Date) menjadi `Date`.
 */
export const dateTimeInputSchema = z
  .union([z.string(), z.date()])
  .transform((value, ctx) => {
    if (value instanceof Date) {
      if (Number.isNaN(value.getTime())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Format tanggal/waktu tidak valid.',
        });
        return z.NEVER;
      }
      return value;
    }
    const trimmed = value.trim();
    if (!trimmed) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Tanggal/waktu wajib diisi.',
      });
      return z.NEVER;
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Format tanggal/waktu tidak valid.',
      });
      return z.NEVER;
    }
    return parsed;
  });

export function buildPaginationMeta(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

