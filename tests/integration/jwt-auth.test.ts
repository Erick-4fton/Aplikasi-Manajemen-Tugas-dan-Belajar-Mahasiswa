import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { POST as jwtLoginRoute } from '@/app/api/auth/jwt/login/route';
import { POST as jwtLogoutRoute } from '@/app/api/auth/jwt/logout/route';
import { POST as jwtRefreshRoute } from '@/app/api/auth/jwt/refresh/route';
import { GET as meRoute } from '@/app/api/auth/me/route';
import { GET as lecturerDashboardRoute } from '@/app/api/guru-dosen/dashboard/route';
import { GET as studentDashboardRoute } from '@/app/api/mahasiswa/dashboard/route';
import { prisma } from '@/lib/prisma';
import { buildLoginThrottleKey, clearLoginRateLimit } from '@/lib/rate-limit';
import { disconnectRedis } from '@/lib/redis';

describe('JWT Authentication Integration (Login, Bearer RBAC, Refresh & Revocation)', () => {
  const clearThrottles = async () => {
    await Promise.all([
      clearLoginRateLimit(buildLoginThrottleKey('mhs1', '10.20.0.1')),
      clearLoginRateLimit(buildLoginThrottleKey('mhs1', '10.20.0.2')),
      clearLoginRateLimit(buildLoginThrottleKey('dosen1', '10.20.0.3')),
    ]);
  };

  beforeAll(async () => {
    await clearThrottles();
  });

  afterAll(async () => {
    await clearThrottles();
    await disconnectRedis();
    await prisma.$disconnect();
  });

  it('rejects invalid credentials with 401 and issues JWT pair on valid login', async () => {
    const badRes = await jwtLoginRoute(
      new Request('http://127.0.0.1:3000/api/auth/jwt/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '10.20.0.1',
        },
        body: JSON.stringify({ username: 'mhs1', password: 'wrong-password' }),
      })
    );
    expect(badRes.status).toBe(401);

    const loginRes = await jwtLoginRoute(
      new Request('http://127.0.0.1:3000/api/auth/jwt/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '10.20.0.2',
        },
        body: JSON.stringify({ username: 'mhs1', password: 'password' }),
      })
    );
    expect(loginRes.status).toBe(200);
    const loginJson = (await loginRes.json()) as {
      data: {
        tokenType: string;
        accessToken: string;
        refreshToken: string;
        user: { username: string; role: string };
      };
    };

    expect(loginJson.data.tokenType).toBe('Bearer');
    expect(loginJson.data.user.username).toBe('mhs1');
    expect(loginJson.data.user.role).toBe('mahasiswa');

    const bearerHeaders = new Headers({
      authorization: `Bearer ${loginJson.data.accessToken}`,
    });

    const meRes = await meRoute(
      new Request('http://127.0.0.1:3000/api/auth/me', { headers: bearerHeaders })
    );
    expect(meRes.status).toBe(200);

    const mhsDashRes = await studentDashboardRoute(
      new Request('http://127.0.0.1:3000/api/mahasiswa/dashboard', { headers: bearerHeaders })
    );
    expect(mhsDashRes.status).toBe(200);

    const forbiddenDashRes = await lecturerDashboardRoute(
      new Request('http://127.0.0.1:3000/api/guru-dosen/dashboard', { headers: bearerHeaders })
    );
    expect(forbiddenDashRes.status).toBe(403);
  });

  it('rotates refresh token and revokes access + refresh tokens on logout', async () => {
    const loginRes = await jwtLoginRoute(
      new Request('http://127.0.0.1:3000/api/auth/jwt/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '10.20.0.3',
        },
        body: JSON.stringify({ username: 'dosen1', password: 'password' }),
      })
    );
    expect(loginRes.status).toBe(200);
    const { data: initialTokens } = (await loginRes.json()) as {
      data: { accessToken: string; refreshToken: string };
    };

    const refreshRes = await jwtRefreshRoute(
      new Request('http://127.0.0.1:3000/api/auth/jwt/refresh', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken: initialTokens.refreshToken }),
      })
    );
    expect(refreshRes.status).toBe(200);
    const { data: rotatedTokens } = (await refreshRes.json()) as {
      data: { accessToken: string; refreshToken: string };
    };
    expect(rotatedTokens.accessToken).toBeTruthy();
    expect(rotatedTokens.refreshToken).not.toBe(initialTokens.refreshToken);

    // Old refresh token must fail reuse check
    const reuseRes = await jwtRefreshRoute(
      new Request('http://127.0.0.1:3000/api/auth/jwt/refresh', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken: initialTokens.refreshToken }),
      })
    );
    expect(reuseRes.status).toBe(401);

    // Logout revokes rotated access & refresh tokens
    const logoutRes = await jwtLogoutRoute(
      new Request('http://127.0.0.1:3000/api/auth/jwt/logout', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${rotatedTokens.accessToken}`,
        },
        body: JSON.stringify({ refreshToken: rotatedTokens.refreshToken }),
      })
    );
    expect(logoutRes.status).toBe(200);

    const afterLogoutMe = await meRoute(
      new Request('http://127.0.0.1:3000/api/auth/me', {
        headers: { authorization: `Bearer ${rotatedTokens.accessToken}` },
      })
    );
    expect(afterLogoutMe.status).toBe(401);
  });
});

