import { NotFoundError, ValidationError } from '@/lib/errors';
import { parseBigIntId } from '@/lib/serializer';

/**
 * Mengambil dan memvalidasi parameter `[id]` route dinamis Next.js 15 sebagai BigInt positif.
 */
export async function parseRouteBigIntId<T extends Record<string, string>>(
  params: Promise<T>,
  key: keyof T = 'id' as keyof T
): Promise<bigint> {
  const resolved = await params;
  const parsed = parseBigIntId(resolved[key]);
  if (parsed === null) {
    throw new NotFoundError('Resource tidak ditemukan.');
  }
  return parsed;
}

/**
 * Mengonversi query string URL ke object datar untuk validasi Zod.
 */
export function searchParamsToObject(url: string): Record<string, string> {
  const { searchParams } = new URL(url);
  return Object.fromEntries(searchParams.entries());
}

/**
 * Membaca payload JSON request secara aman dan melempar `422 ValidationError` bila body rusak.
 */
export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ValidationError('Payload JSON tidak valid.');
  }
}

