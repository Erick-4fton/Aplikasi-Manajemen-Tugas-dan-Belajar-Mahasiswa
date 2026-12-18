import type { ConnectionOptions } from 'bullmq';
import { getServerEnv } from '@/lib/env';

/**
 * Mengurai `REDIS_URL` menjadi `ConnectionOptions` BullMQ `6.7.10` dengan
 * `maxRetriesPerRequest: null` sesuai syarat Worker & QueueEvents pada Redis `8`.
 */
export function getBullMqConnectionOptions(): ConnectionOptions {
  const { REDIS_URL } = getServerEnv();
  const parsed = new URL(REDIS_URL);
  const dbPath = parsed.pathname.replace(/^\//, '');
  const db = dbPath ? Number(dbPath) : undefined;

  return {
    host: parsed.hostname || '127.0.0.1',
    port: parsed.port ? Number(parsed.port) : 6379,
    ...(parsed.username ? { username: decodeURIComponent(parsed.username) } : {}),
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
    ...(Number.isInteger(db) ? { db } : {}),
    ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
  };
}

export function createQueueRedisConnection(): ConnectionOptions {
  return getBullMqConnectionOptions();
}

export function createWorkerRedisConnection(): ConnectionOptions {
  return getBullMqConnectionOptions();
}

