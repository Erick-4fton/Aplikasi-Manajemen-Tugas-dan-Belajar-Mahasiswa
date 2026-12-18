import { AppError } from '@/lib/errors';
import { redis } from '@/lib/redis';

interface MemoryBucket {
  count: number;
  expiresAtMs: number;
}

const globalForRateLimit = globalThis as unknown as {
  __loginRateLimitStore?: Map<string, MemoryBucket>;
};

function getMemoryStore(): Map<string, MemoryBucket> {
  if (!globalForRateLimit.__loginRateLimitStore) {
    globalForRateLimit.__loginRateLimitStore = new Map();
  }
  return globalForRateLimit.__loginRateLimitStore;
}

export function buildLoginThrottleKey(username: string, ip: string): string {
  const normalizedUser = username.trim().toLowerCase() || 'anonymous';
  const normalizedIp = ip.trim() || 'unknown';
  return `auth:login_rl:${normalizedUser}|${normalizedIp}`;
}

export function extractClientIp(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) {
      return first;
    }
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  return realIp || '127.0.0.1';
}

export async function checkLoginRateLimit(
  key: string,
  maxAttempts = 5,
  windowSeconds = 60
): Promise<void> {
  try {
    const rawCount = await redis.get(key);
    const count = rawCount ? Number(rawCount) : 0;
    if (count >= maxAttempts) {
      const ttl = await redis.ttl(key);
      const waitSeconds = ttl > 0 ? ttl : windowSeconds;
      throw new AppError(
        429,
        'RATE_LIMITED',
        `Terlalu banyak percobaan login. Coba lagi dalam ${waitSeconds} detik.`
      );
    }
    return;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
  }

  const store = getMemoryStore();
  const bucket = store.get(key);
  const now = Date.now();
  if (bucket && bucket.expiresAtMs > now && bucket.count >= maxAttempts) {
    const waitSeconds = Math.max(1, Math.ceil((bucket.expiresAtMs - now) / 1000));
    throw new AppError(
      429,
      'RATE_LIMITED',
      `Terlalu banyak percobaan login. Coba lagi dalam ${waitSeconds} detik.`
    );
  }
}

export async function recordFailedLoginAttempt(
  key: string,
  windowSeconds = 60
): Promise<number> {
  try {
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, windowSeconds);
    }
    return count;
  } catch {
    const store = getMemoryStore();
    const now = Date.now();
    const existing = store.get(key);
    if (!existing || existing.expiresAtMs <= now) {
      store.set(key, { count: 1, expiresAtMs: now + windowSeconds * 1000 });
      return 1;
    }
    existing.count += 1;
    return existing.count;
  }
}

export async function clearLoginRateLimit(key: string): Promise<void> {
  getMemoryStore().delete(key);
  try {
    await redis.del(key);
  } catch {
    // Fallback aman bila Redis sedang tidak aktif pada unit test
  }
}

/**
 * Rate limiter terdistribusi berbasis Redis (`INCR` + `EXPIRE`) dengan fallback in-memory
 * untuk melindungi endpoint integrasi API eksternal/internal dari penyalahgunaan.
 */
export async function checkApiRateLimit(
  key: string,
  maxRequests = 30,
  windowSeconds = 60
): Promise<void> {
  try {
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, windowSeconds);
    }
    if (count > maxRequests) {
      const ttl = await redis.ttl(key);
      const waitSeconds = ttl > 0 ? ttl : windowSeconds;
      throw new AppError(
        429,
        'RATE_LIMITED',
        `Batas permintaan API tercapai. Coba lagi dalam ${waitSeconds} detik.`
      );
    }
    return;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
  }

  const store = getMemoryStore();
  const now = Date.now();
  const existing = store.get(key);
  if (!existing || existing.expiresAtMs <= now) {
    store.set(key, { count: 1, expiresAtMs: now + windowSeconds * 1000 });
    return;
  }
  existing.count += 1;
  if (existing.count > maxRequests) {
    const waitSeconds = Math.max(1, Math.ceil((existing.expiresAtMs - now) / 1000));
    throw new AppError(
      429,
      'RATE_LIMITED',
      `Batas permintaan API tercapai. Coba lagi dalam ${waitSeconds} detik.`
    );
  }
}

