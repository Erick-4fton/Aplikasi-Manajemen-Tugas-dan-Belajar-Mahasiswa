import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auth } from '@/lib/auth';
import { clearAllAuthSessions, revokeUserSessions } from '@/lib/auth-prisma-bridge';
import { prisma } from '@/lib/prisma';
import { disconnectRedis } from '@/lib/redis';
import { getServerSession } from '@/lib/session';
import { createAdminAccount } from '@/modules/auth/service';

const DROPPED_LARAVEL_INFRA_TABLES = [
  'sessions',
  'cache',
  'cache_locks',
  'jobs',
  'job_batches',
  'failed_jobs',
  'migrations',
];

describe('Phase 9 Zero-Data-Loss Cutover & Stateful Auth Parity', () => {
  const testAdminUsername = `__test_p9_adm_${Date.now()}`;

  beforeAll(async () => {
    await clearAllAuthSessions();
  });

  afterAll(async () => {
    await clearAllAuthSessions();
    await prisma.user.deleteMany({
      where: { username: testAdminUsername },
    });
    await disconnectRedis();
    await prisma.$disconnect();
  });

  it('persists Better Auth sessions in MySQL auth_sessions and revokes them from DB', async () => {
    const loginRes = await auth.handler(
      new Request('http://localhost:3000/api/auth/sign-in/username', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '10.9.0.1',
        },
        body: JSON.stringify({ username: 'mhs1', password: 'password' }),
      })
    );
    expect(loginRes.status).toBe(200);

    const setCookie = loginRes.headers.get('set-cookie');
    expect(setCookie).toBeTruthy();
    const cookieHeader = setCookie!.split(';')[0] ?? '';

    const dbSessionsBefore = await prisma.authSession.count({
      where: { userId: BigInt(2) },
    });
    expect(dbSessionsBefore).toBeGreaterThanOrEqual(1);

    const session = await getServerSession(new Headers({ cookie: cookieHeader }));
    expect(session?.user.username).toBe('mhs1');
    expect(session?.user.role).toBe('mahasiswa');

    const revoked = await revokeUserSessions(BigInt(2));
    expect(revoked).toBeGreaterThanOrEqual(1);

    const dbSessionsAfter = await prisma.authSession.count({
      where: { userId: BigInt(2) },
    });
    expect(dbSessionsAfter).toBe(0);
    expect(await getServerSession(new Headers({ cookie: cookieHeader }))).toBeNull();
  });

  it('authenticates legacy $2y$12$ accounts and provisioned admin via auth_accounts', async () => {
    const adminPassword = 'AdminPass!2026';
    await createAdminAccount({
      username: testAdminUsername,
      password: adminPassword,
    });

    const accounts: Array<{ username: string; password: string; expectedRole: string; ip: string }> = [
      { username: 'mhs1', password: 'password', expectedRole: 'mahasiswa', ip: '10.9.0.2' },
      { username: 'dosen1', password: 'password', expectedRole: 'guru_dosen', ip: '10.9.0.3' },
      { username: testAdminUsername, password: adminPassword, expectedRole: 'admin', ip: '10.9.0.4' },
    ];

    for (const account of accounts) {
      const res = await auth.handler(
        new Request('http://localhost:3000/api/auth/sign-in/username', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-forwarded-for': account.ip,
          },
          body: JSON.stringify({ username: account.username, password: account.password }),
        })
      );
      expect(res.status).toBe(200);

      const cookieHeader = (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
      const session = await getServerSession(new Headers({ cookie: cookieHeader }));
      expect(session?.user.username).toBe(account.username);
      expect(session?.user.role).toBe(account.expectedRole);
    }

    const legacyAdminAccount = await prisma.authAccount.findFirst({
      where: {
        providerId: 'credential',
        user: { username: 'admin', role: 'admin' },
      },
      select: { password: true },
    });
    expect(legacyAdminAccount?.password?.startsWith('$2y$12$')).toBe(true);
  });

  it('confirms zero data anomalies and absence of all 7 dropped Laravel infra tables', async () => {
    const [academicAnomalies, notifAnomalies, rawTables, usersCount, credAccountsCount] =
      await Promise.all([
        prisma.tugas.count({
          where: {
            task_type: 'academic',
            OR: [
              { id_mahasiswa_pemilik: { not: null } },
              { id_status: { not: null } },
            ],
          },
        }),
        prisma.notifikasi.count({
          where: {
            AND: [
              { dedup_key: { not: { startsWith: 'academic_task_assigned:' } } },
              { dedup_key: { not: { startsWith: 'academic_task_deadline:' } } },
              { dedup_key: { not: { startsWith: 'study_activity_reminder:' } } },
            ],
          },
        }),
        prisma.$queryRawUnsafe<Array<Record<string, unknown>>>('SHOW TABLES'),
        prisma.user.count(),
        prisma.authAccount.count({ where: { providerId: 'credential' } }),
      ]);

    expect(academicAnomalies).toBe(0);
    expect(notifAnomalies).toBe(0);
    expect(credAccountsCount).toBeGreaterThanOrEqual(usersCount);

    const tableNames = new Set(rawTables.map((row) => String(Object.values(row)[0])));
    for (const droppedTable of DROPPED_LARAVEL_INFRA_TABLES) {
      expect(tableNames.has(droppedTable)).toBe(false);
    }
    expect(tableNames.has('auth_sessions')).toBe(true);
    expect(tableNames.has('auth_accounts')).toBe(true);
    expect(tableNames.has('auth_verifications')).toBe(true);
  });
});

