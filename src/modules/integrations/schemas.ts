import { z } from 'zod';
import { formatJakartaDate } from '@/lib/timezone';

function getCurrentWibYear(): number {
  return Number(formatJakartaDate(new Date()).slice(0, 4));
}

export const holidayQuerySchema = z.object({
  year: z.coerce
    .number()
    .int('Tahun harus berupa bilangan bulat.')
    .min(2000, 'Tahun minimal 2000.')
    .max(2100, 'Tahun maksimal 2100.')
    .default(() => getCurrentWibYear()),
  refresh: z
    .enum(['true', '1', 'false', '0'])
    .optional()
    .transform((val) => val === 'true' || val === '1'),
});

export const nagerHolidayItemSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal hari libur harus YYYY-MM-DD.'),
  localName: z.string().min(1),
  name: z.string().min(1),
  countryCode: z.string().min(2),
  global: z.boolean().optional().default(true),
  types: z.array(z.string()).optional().default([]),
});

export const nagerHolidayListSchema = z.array(nagerHolidayItemSchema);

export type PublicHolidayItem = z.infer<typeof nagerHolidayItemSchema>;

export const studyRecommendationsQuerySchema = z.object({
  year: z.coerce
    .number()
    .int('Tahun harus berupa bilangan bulat.')
    .min(2000, 'Tahun minimal 2000.')
    .max(2100, 'Tahun maksimal 2100.')
    .default(() => getCurrentWibYear()),
  days: z.coerce
    .number()
    .int('Rentang hari harus berupa bilangan bulat.')
    .min(1, 'Rentang hari minimal 1 hari.')
    .max(60, 'Rentang hari maksimal 60 hari.')
    .default(14),
});

