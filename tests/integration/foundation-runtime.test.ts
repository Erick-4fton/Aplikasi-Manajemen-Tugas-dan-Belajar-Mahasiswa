import { Queue, Worker } from 'bullmq';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getBullMqConnectionOptions } from '@/jobs/connection';
import { auth } from '@/lib/auth';
import { clearAllAuthSessions, revokeUserSessions } from '@/lib/auth-prisma-bridge';
import { prisma } from '@/lib/prisma';
import { disconnectRedis, redis } from '@/lib/redis';
import { getServerSession } from '@/lib/session';
import { AuthGuardError, requireAuth, requireRole } from '@/modules/auth/guard';

describe('Phase 2 Integration Verification (MySQL 8.4 + Better Auth + Redis 8 + BullMQ)', () => {
  beforeAll(async () => {
    await clearAllAuthSessions();
  });

  afterAll(async () => {
    await clearAllAuthSessions();
    await disconnectRedis();
    await prisma.$disconnect();
  });

  it('reads baseline reference tables from MySQL 8.4 via Prisma 7', async () => {
    const [prioritasCount, statusTugasCount, statusBelajarCount, usersCount] =
      await Promise.all([
        prisma.prioritas.count(),
        prisma.statusTugas.count(),
        prisma.statusBelajar.count(),
        prisma.user.count(),
      ]);

    expect(prioritasCount).toBe(3);
    expect(statusTugasCount).toBe(3);
    expect(statusBelajarCount).toBe(3);
    expect(usersCount).toBeGreaterThanOrEqual(3);
  });

  it('authenticates legacy $2y$12$ users via Better Auth and enforces guards', async () => {
    const wrongRes = await auth.handler(
      new Request('http://localhost:3000/api/auth/sign-in/username', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: 'mhs1', password: 'invalid-password' }),
      })
    );
    expect(wrongRes.status).toBe(401);

    const loginRes = await auth.handler(
      new Request('http://localhost:3000/api/auth/sign-in/username', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: 'mhs1', password: 'password' }),
      })
    );
    expect(loginRes.status).toBe(200);

    const setCookie = loginRes.headers.get('set-cookie');
    expect(setCookie).toBeTruthy();
    const cookieHeader = setCookie!.split(';')[0] ?? '';

    const reqHeaders = new Headers({ cookie: cookieHeader });
    const session = await getServerSession(reqHeaders);
    expect(session).not.toBeNull();
    expect(session?.user.username).toBe('mhs1');
    expect(session?.user.role).toBe('mahasiswa');
    expect(session?.user.id).toBe(BigInt(2));
    expect(session?.user.mahasiswaId).toBe(BigInt(1));

    await expect(requireAuth({ headers: reqHeaders })).resolves.toBeDefined();
    await expect(requireRole(['mahasiswa'], { headers: reqHeaders })).resolves.toBeDefined();
    await expect(requireRole(['guru_dosen'], { headers: reqHeaders })).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    } satisfies Partial<AuthGuardError>);

    expect(await revokeUserSessions(BigInt(2))).toBe(1);
    expect(await getServerSession(reqHeaders)).toBeNull();
  });

  it('executes BullMQ queue, worker, and job scheduler roundtrip on Redis 8', async () => {
    const prefix = 'test_p2f_tmp';
    const queueName = 'foundation_smoke';
    const pong = await redis.ping();
    expect(pong).toBe('PONG');

    const connection = getBullMqConnectionOptions();
    const queue = new Queue(queueName, { connection, prefix });

    let processedJobName: string | null = null;
    const donePromise = new Promise<void>((resolve, reject) => {
      const worker = new Worker(
        queueName,
        async (job) => {
          processedJobName = job.name;
          return { processed: true };
        },
        { connection, prefix }
      );
      worker.on('completed', () => {
        void worker.close().then(resolve).catch(reject);
      });
      worker.on('failed', (_job, err) => {
        void worker.close().finally(() => reject(err));
      });
    });

    const job = await queue.add('smoke-job', { ok: true });
    await donePromise;
    expect(job.id).toBeTruthy();
    expect(processedJobName).toBe('smoke-job');

    await queue.upsertJobScheduler(
      'smoke-scheduler',
      { pattern: '*/15 * * * *' },
      { name: 'smoke-cron' }
    );
    const schedulers = await queue.getJobSchedulers();
    expect(schedulers.length).toBeGreaterThanOrEqual(1);
    expect(await queue.removeJobScheduler('smoke-scheduler')).toBe(true);

    await queue.obliterate({ force: true });
    await queue.close();

    const leftoverKeys = await redis.keys(`${prefix}:*`);
    if (leftoverKeys.length > 0) {
      await redis.del(...leftoverKeys);
    }
    expect(await redis.keys(`${prefix}:*`)).toHaveLength(0);
  });
});

