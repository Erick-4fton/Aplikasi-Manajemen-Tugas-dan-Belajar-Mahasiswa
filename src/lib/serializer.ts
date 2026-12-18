export type Serialized<T> = T extends bigint
  ? string
  : T extends Date
    ? string
    : T extends Array<infer U>
      ? Array<Serialized<U>>
      : T extends object
        ? { [K in keyof T]: Serialized<T[K]> }
        : T;

/**
 * Mengonversi seluruh nilai BigInt menjadi string dan Date menjadi ISO-8601
 * secara rekursif agar aman diserialisasi oleh JSON.stringify() di Next.js API.
 */
export function serializeBigInt<T>(data: T): Serialized<T> {
  if (typeof data === 'bigint') {
    return data.toString() as Serialized<T>;
  }

  if (data instanceof Date) {
    return data.toISOString() as Serialized<T>;
  }

  if (Array.isArray(data)) {
    return data.map((item) => serializeBigInt(item)) as Serialized<T>;
  }

  if (data !== null && typeof data === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
      result[key] = serializeBigInt(value);
    }
    return result as Serialized<T>;
  }

  return data as Serialized<T>;
}

/**
 * Mem-parse parameter ID (string/number/bigint) menjadi BigInt positif yang aman.
 * Mengembalikan null bila input tidak valid atau <= 0.
 */
export function parseBigIntId(value: string | number | bigint | null | undefined): bigint | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'bigint') {
    return value > BigInt(0) ? value : null;
  }

  if (typeof value === 'number') {
    if (!Number.isInteger(value) || value <= 0) {
      return null;
    }
    return BigInt(value);
  }

  const trimmed = value.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) {
    return null;
  }

  try {
    const parsed = BigInt(trimmed);
    return parsed > BigInt(0) ? parsed : null;
  } catch {
    return null;
  }
}

