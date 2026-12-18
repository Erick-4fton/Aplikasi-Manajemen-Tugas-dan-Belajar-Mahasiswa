import IORedis from 'ioredis';
import { getServerEnv } from '@/lib/env';

const globalForRedis = globalThis as unknown as {
  redisInstance?: IORedis;
};

/**
 * Membuat koneksi IORedis terdedikasi untuk BullMQ Worker / QueueEvents
 * yang wajib menggunakan `maxRetriesPerRequest: null`.
 */
export function createBullMqRedisConnection(): IORedis {
  const { REDIS_URL } = getServerEnv();
  return new IORedis(REDIS_URL, {
    maxRetriesPerRequest: null,
  });
}

/**
 * Mengembalikan singleton client Redis 8 untuk cache & rate limiting.
 */
export function getRedis(): IORedis {
  if (!globalForRedis.redisInstance) {
    const { REDIS_URL } = getServerEnv();
    globalForRedis.redisInstance = new IORedis(REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 3,
    });
  }
  return globalForRedis.redisInstance;
}

export async function disconnectRedis(): Promise<void> {
  if (globalForRedis.redisInstance) {
    await globalForRedis.redisInstance.quit();
    globalForRedis.redisInstance = undefined;
  }
}

export const redis: IORedis = new Proxy({} as IORedis, {
  get(_target, prop, receiver) {
    const client = getRedis();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

