import { UpstreamError, UpstreamTimeoutError, validateWithZod } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { redis } from '@/lib/redis';
import {
  holidayQuerySchema,
  nagerHolidayListSchema,
  type PublicHolidayItem,
} from '@/modules/integrations/schemas';

const NAGER_PUBLIC_HOLIDAYS_BASE_URL = 'https://date.nager.at/api/v3/PublicHolidays';
const COUNTRY_CODE = 'ID';
const HOLIDAY_CACHE_TTL_SECONDS = 24 * 60 * 60;
const DEFAULT_UPSTREAM_TIMEOUT_MS = 5000;

export interface HolidayFetchResult {
  countryCode: 'ID';
  year: number;
  source: 'cache' | 'upstream';
  cachedAt: string;
  total: number;
  holidays: PublicHolidayItem[];
}

export interface GetHolidaysOptions {
  fetchImpl?: typeof fetch;
  bypassCache?: boolean;
  timeoutMs?: number;
}

function buildCacheKey(year: number): string {
  return `integrations:holidays:${COUNTRY_CODE}:${year}`;
}

function isTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return error.name === 'TimeoutError' || error.name === 'AbortError';
}

/**
 * Mengambil daftar hari libur nasional Indonesia dari Nager.Date Public Holidays API
 * dengan validasi input Zod, SSRF-safe hardcoded upstream URL, timeout 5 detik,
 * serta Redis cache ber-TTL 24 jam.
 */
export async function getIndonesianPublicHolidays(
  rawQuery: unknown,
  options: GetHolidaysOptions = {}
): Promise<HolidayFetchResult> {
  const query = validateWithZod(holidayQuerySchema, rawQuery ?? {});
  const cacheKey = buildCacheKey(query.year);
  const bypassCache = Boolean(options.bypassCache || query.refresh);

  if (!bypassCache) {
    try {
      const cachedRaw = await redis.get(cacheKey);
      if (cachedRaw) {
        const parsedCache = JSON.parse(cachedRaw) as {
          cachedAt: string;
          holidays: PublicHolidayItem[];
        };
        const validated = nagerHolidayListSchema.safeParse(parsedCache.holidays);
        if (validated.success) {
          return {
            countryCode: COUNTRY_CODE,
            year: query.year,
            source: 'cache',
            cachedAt: parsedCache.cachedAt,
            total: validated.data.length,
            holidays: validated.data,
          };
        }
      }
    } catch {
      // Cache read miss/failure tidak memblokir upstream fetch
    }
  }

  const upstreamUrl = `${NAGER_PUBLIC_HOLIDAYS_BASE_URL}/${query.year}/${COUNTRY_CODE}`;
  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_UPSTREAM_TIMEOUT_MS;

  let response: Response;
  try {
    response = await fetchFn(upstreamUrl, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        'user-agent': 'ManajemenTugasMahasiswa/2.1.0',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (isTimeoutError(error)) {
      logger.warn('Upstream holiday API timeout', { year: query.year, timeoutMs });
      throw new UpstreamTimeoutError(
        'Permintaan ke API kalender hari libur melebihi batas waktu.'
      );
    }
    logger.error('Upstream holiday API network error', { year: query.year, error });
    throw new UpstreamError('Gagal menghubungi layanan kalender hari libur nasional.');
  }

  if (!response.ok) {
    logger.warn('Upstream holiday API returned non-2xx', {
      year: query.year,
      status: response.status,
    });
    throw new UpstreamError(
      `Layanan kalender hari libur merespons status HTTP ${response.status}.`
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new UpstreamError('Format JSON dari layanan kalender hari libur tidak valid.');
  }

  const validatedList = nagerHolidayListSchema.safeParse(payload);
  if (!validatedList.success) {
    throw new UpstreamError('Struktur data hari libur dari layanan eksternal tidak sesuai kontrak.');
  }

  const holidays = [...validatedList.data].sort((a, b) => a.date.localeCompare(b.date));
  const cachedAt = new Date().toISOString();

  try {
    await redis.set(
      cacheKey,
      JSON.stringify({ cachedAt, holidays }),
      'EX',
      HOLIDAY_CACHE_TTL_SECONDS
    );
  } catch {
    // Tetap kembalikan data upstream bila Redis sedang tidak tersedia
  }

  return {
    countryCode: COUNTRY_CODE,
    year: query.year,
    source: 'upstream',
    cachedAt,
    total: holidays.length,
    holidays,
  };
}

