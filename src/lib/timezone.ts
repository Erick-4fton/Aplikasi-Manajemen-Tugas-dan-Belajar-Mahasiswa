export const APP_TIMEZONE = 'Asia/Jakarta';
const JAKARTA_UTC_OFFSET_MS = 7 * 60 * 60 * 1000;

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: APP_TIMEZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

/**
 * Memformat timestamp UTC ke tampilan manusia dalam zona waktu Asia/Jakarta (WIB).
 */
export function formatJakartaDateTime(value: Date | string): string {
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return `${dateTimeFormatter.format(date)} WIB`;
}

/**
 * Mengembalikan tanggal kalender `YYYY-MM-DD` pada zona waktu Asia/Jakarta.
 */
export function formatJakartaDate(value: Date | string): string {
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Tanggal tidak valid.');
  }
  const shifted = new Date(date.getTime() + JAKARTA_UTC_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Menghitung rentang waktu UTC [startUtc, endUtc) untuk hari kalender WIB
 * pada `referenceDate + offsetDays` (mis. offsetDays = 1 untuk deadline H-1).
 */
export function getJakartaDayUtcRange(
  offsetDays = 0,
  referenceDate: Date = new Date()
): { dateKeyWib: string; startUtc: Date; endUtc: Date } {
  const shifted = new Date(referenceDate.getTime() + JAKARTA_UTC_OFFSET_MS);
  const targetUtcMidnightShifted = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate() + offsetDays,
    0,
    0,
    0,
    0
  );

  const startUtc = new Date(targetUtcMidnightShifted - JAKARTA_UTC_OFFSET_MS);
  const endUtc = new Date(startUtc.getTime() + 24 * 60 * 60 * 1000);
  const dateKeyWib = formatJakartaDate(startUtc);

  return { dateKeyWib, startUtc, endUtc };
}

