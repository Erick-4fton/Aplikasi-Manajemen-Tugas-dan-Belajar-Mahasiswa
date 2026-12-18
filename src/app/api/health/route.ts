import { performance } from 'node:perf_hooks';
import { NextResponse } from 'next/server';
import { getServerEnv } from '@/lib/env';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { redis } from '@/lib/redis';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const env = getServerEnv();

    const dbStart = performance.now();
    await prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Number((performance.now() - dbStart).toFixed(2));

    const redisStart = performance.now();
    const redisPing = await redis.ping();
    const redisLatencyMs = Number((performance.now() - redisStart).toFixed(2));

    const mem = process.memoryUsage();

    return NextResponse.json(
      {
        status: 'ok',
        service: env.APP_NAME,
        environment: env.NODE_ENV,
        timezone: env.TZ,
        database: 'connected',
        redis: redisPing === 'PONG' ? 'connected' : redisPing,
        observability: {
          uptimeSeconds: Math.round(process.uptime()),
          dbLatencyMs,
          redisLatencyMs,
          memoryMb: {
            rss: Number((mem.rss / (1024 * 1024)).toFixed(1)),
            heapUsed: Number((mem.heapUsed / (1024 * 1024)).toFixed(1)),
            heapTotal: Number((mem.heapTotal / (1024 * 1024)).toFixed(1)),
          },
        },
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    logger.error('Health check failed', { error });

    const isProduction = process.env.NODE_ENV === 'production';

    return NextResponse.json(
      {
        status: 'error',
        message: isProduction
          ? 'Konfigurasi atau koneksi server bermasalah'
          : error instanceof Error
            ? error.message
            : 'Health check gagal',
      },
      { status: 500 }
    );
  }
}
