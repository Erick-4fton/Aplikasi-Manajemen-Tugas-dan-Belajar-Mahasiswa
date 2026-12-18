import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GET as getHolidaysRoute } from '@/app/api/integrations/holidays/route';
import { GET as getStudyRecommendationsRoute } from '@/app/api/mahasiswa/study-recommendations/route';
import { auth } from '@/lib/auth';
import { clearAllAuthSessions } from '@/lib/auth-prisma-bridge';
import { prisma } from '@/lib/prisma';
import { disconnectRedis, redis } from '@/lib/redis';
import { getIndonesianPublicHolidays } from '@/modules/integrations/holidays';
import { getStudentStudyRecommendations } from '@/modules/integrations/service';
import type { AuthenticatedUser } from '@/modules/auth/types';

async function signInAs(username: string, ip: string): Promise<string> {
  const res = await auth.handler(
    new Request('http://localhost:3000/api/auth/sign-in/username', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': ip,
      },
      body: JSON.stringify({ username, password: 'password' }),
    })
  );
  expect(res.status).toBe(200);
  return (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
}

describe('Phase 10 API Integration: Nager.Date Holidays + Study Planner Expert System', () => {
  const cacheKey2026 = 'integrations:holidays:ID:2026';

  beforeAll(async () => {
    await clearAllAuthSessions();
    await redis.del(cacheKey2026, 'api:holidays:2', 'api:holidays:1', 'api:study_rec:2');
  });

  afterAll(async () => {
    await clearAllAuthSessions();
    await redis.del(cacheKey2026, 'api:holidays:2', 'api:holidays:1', 'api:study_rec:2');
    await disconnectRedis();
    await prisma.$disconnect();
  });

  it('Scenario 1 (Success): fetches live Nager.Date ID holidays and serves subsequent requests from Redis cache', async () => {
    const cookie = await signInAs('mhs1', '10.10.0.1');

    const firstRes = await getHolidaysRoute(
      new Request('http://localhost:3000/api/integrations/holidays?year=2026&refresh=true', {
        headers: { cookie },
      })
    );
    expect(firstRes.status).toBe(200);
    const firstJson = (await firstRes.json()) as {
      data: { countryCode: string; year: number; source: string; total: number; holidays: unknown[] };
    };
    expect(firstJson.data.countryCode).toBe('ID');
    expect(firstJson.data.year).toBe(2026);
    expect(firstJson.data.source).toBe('upstream');
    expect(firstJson.data.total).toBeGreaterThan(0);

    const secondRes = await getHolidaysRoute(
      new Request('http://localhost:3000/api/integrations/holidays?year=2026', {
        headers: { cookie },
      })
    );
    expect(secondRes.status).toBe(200);
    const secondJson = (await secondRes.json()) as {
      data: { source: string; total: number };
    };
    expect(secondJson.data.source).toBe('cache');
    expect(secondJson.data.total).toBe(firstJson.data.total);
  });

  it('Scenario 2 (Success): combines MySQL student tasks with holiday API via Expert System', async () => {
    const cookie = await signInAs('mhs1', '10.10.0.2');

    const res = await getStudyRecommendationsRoute(
      new Request('http://localhost:3000/api/mahasiswa/study-recommendations?year=2026&days=30', {
        headers: { cookie },
      })
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      data: {
        holidaySyncStatus: string;
        holidaySource: string;
        summary: { totalActiveTasks: number };
        rulesReference: Array<{ code: string }>;
      };
    };
    expect(json.data.holidaySyncStatus).toBe('ok');
    expect(['cache', 'upstream']).toContain(json.data.holidaySource);
    expect(json.data.summary.totalActiveTasks).toBeGreaterThanOrEqual(0);
    expect(json.data.rulesReference.length).toBe(6);
  });

  it('Scenario 3 (Failure): rejects unauthenticated (401), invalid year (422), and wrong role (403)', async () => {
    const unauthRes = await getHolidaysRoute(
      new Request('http://localhost:3000/api/integrations/holidays?year=2026')
    );
    expect(unauthRes.status).toBe(401);

    const studentCookie = await signInAs('mhs1', '10.10.0.3');
    const invalidRes = await getHolidaysRoute(
      new Request('http://localhost:3000/api/integrations/holidays?year=1800', {
        headers: { cookie: studentCookie },
      })
    );
    expect(invalidRes.status).toBe(422);

    const lecturerCookie = await signInAs('dosen1', '10.10.0.4');
    const forbiddenRes = await getStudyRecommendationsRoute(
      new Request('http://localhost:3000/api/mahasiswa/study-recommendations?year=2026', {
        headers: { cookie: lecturerCookie },
      })
    );
    expect(forbiddenRes.status).toBe(403);
  });

  it('Scenario 4 (Failure): handles upstream HTTP 500 (502), timeout (504), and graceful degradation', async () => {
    await expect(
      getIndonesianPublicHolidays(
        { year: 2026, refresh: 'true' },
        {
          bypassCache: true,
          fetchImpl: async () => new Response('Upstream Error', { status: 500 }),
        }
      )
    ).rejects.toMatchObject({ status: 502, code: 'UPSTREAM_ERROR' });

    await expect(
      getIndonesianPublicHolidays(
        { year: 2026, refresh: 'true' },
        {
          bypassCache: true,
          fetchImpl: async () => {
            const err = new Error('The operation was aborted due to timeout');
            err.name = 'TimeoutError';
            throw err;
          },
        }
      )
    ).rejects.toMatchObject({ status: 504, code: 'UPSTREAM_TIMEOUT' });

    const studentActor: AuthenticatedUser = {
      id: BigInt(2),
      username: 'mhs1',
      role: 'mahasiswa',
      isActive: true,
      mustChangePassword: false,
      temporaryPasswordExpiresAt: null,
      mahasiswaId: BigInt(1),
      guruDosenId: null,
      namaLengkap: 'Andi Pratama',
    };

    const degraded = await getStudentStudyRecommendations(
      studentActor,
      { year: 2026, days: 14 },
      {
        bypassCache: true,
        fetchImpl: async () => new Response('Service Unavailable', { status: 503 }),
      }
    );
    expect(degraded.holidaySyncStatus).toBe('degraded');
    expect(degraded.holidaySource).toBe('unavailable');
    expect(degraded.holidaySyncWarning).toContain('503');
  });
});

