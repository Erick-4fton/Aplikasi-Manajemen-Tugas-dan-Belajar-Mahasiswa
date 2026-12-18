import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GET as getAccountRoute } from '@/app/api/account/route';
import {
  GET as getAppearanceRoute,
  PATCH as patchAppearanceRoute,
} from '@/app/api/account/appearance/route';
import { PUT as updatePasswordRoute } from '@/app/api/account/password/route';
import { POST as loginRoute } from '@/app/api/auth/login/route';
import { POST as logoutRoute } from '@/app/api/auth/logout/route';
import { GET as meRoute } from '@/app/api/auth/me/route';
import { POST as registerRoute } from '@/app/api/auth/register/route';
import { clearAllAuthSessions } from '@/lib/auth-prisma-bridge';
import { prisma } from '@/lib/prisma';
import { buildLoginThrottleKey, clearLoginRateLimit } from '@/lib/rate-limit';
import { disconnectRedis } from '@/lib/redis';
import { createAdminAccount, issueTemporaryPassword } from '@/modules/auth/service';
import type { AuthenticatedUser } from '@/modules/auth/types';

function extractCookieHeader(headers: Headers): string {
  const list = typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : [];
  const raw = list.length > 0 ? list : headers.get('set-cookie') ? [headers.get('set-cookie')!] : [];
  return raw.map((item) => item.split(';')[0]).join('; ');
}

describe('Phase 3 Auth Workflows & Account Security (T-AUTH-01..09)', () => {
  const testPrefix = `__test_p3_${Date.now()}`;
  const studentUsername = `${testPrefix}_mhs`;
  const studentNpm = `T99${String(Date.now()).slice(-8)}`;
  const adminUsername = `${testPrefix}_adm`;

  const adminActor: AuthenticatedUser = {
    id: BigInt(3),
    username: 'admin',
    role: 'admin',
    isActive: true,
    mustChangePassword: false,
    temporaryPasswordExpiresAt: null,
    mahasiswaId: null,
    guruDosenId: null,
    namaLengkap: 'admin',
  };

  const cleanupTestData = async () => {
    await clearAllAuthSessions();
    await clearLoginRateLimit(buildLoginThrottleKey(studentUsername, '127.0.0.1'));
    await clearLoginRateLimit(buildLoginThrottleKey('mhs1', '127.0.0.1'));

    await prisma.mahasiswa.deleteMany({
      where: { npm: { startsWith: 'T99' } },
    });
    await prisma.user.deleteMany({
      where: { username: { startsWith: '__test_p3_' } },
    });
  };

  beforeAll(async () => {
    await cleanupTestData();
  });

  afterAll(async () => {
    await cleanupTestData();
    await disconnectRedis();
    await prisma.$disconnect();
  });

  it('T-AUTH-01 & T-AUTH-02: registers Mahasiswa transactionally and ignores injected admin role', async () => {
    const req = new Request('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
      },
      body: JSON.stringify({
        npm: studentNpm,
        nama_lengkap: 'Mahasiswa Uji Phase 3',
        username: studentUsername,
        password: 'Password123!',
        password_confirmation: 'Password123!',
        role: 'admin',
      }),
    });

    const res = await registerRoute(req);
    expect(res.status).toBe(201);

    const json = (await res.json()) as {
      data: { user: { username: string; role: string; npm: string }; redirectTo: string };
    };
    expect(json.data.user.username).toBe(studentUsername);
    expect(json.data.user.role).toBe('mahasiswa');
    expect(json.data.redirectTo).toBe('/mahasiswa/dashboard');
    expect(extractCookieHeader(res.headers)).toContain('better-auth.session_token');
  });

  it('T-AUTH-03, T-AUTH-04 & CSRF/rate limit: handles login, 401 invalid, 403 CSRF, and 429 throttle', async () => {
    const csrfRes = await loginRoute(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://evil.example.com',
        },
        body: JSON.stringify({ username: studentUsername, password: 'Password123!' }),
      })
    );
    expect(csrfRes.status).toBe(403);

    const throttleKey = buildLoginThrottleKey(studentUsername, '127.0.0.1');
    await clearLoginRateLimit(throttleKey);

    for (let i = 0; i < 5; i += 1) {
      const badRes = await loginRoute(
        new Request('http://localhost:3000/api/auth/login', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            origin: 'http://localhost:3000',
          },
          body: JSON.stringify({ username: studentUsername, password: 'WrongPassword!' }),
        })
      );
      expect(badRes.status).toBe(401);
    }

    const rateLimitedRes = await loginRoute(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
        },
        body: JSON.stringify({ username: studentUsername, password: 'Password123!' }),
      })
    );
    expect(rateLimitedRes.status).toBe(429);

    await clearLoginRateLimit(throttleKey);

    const okRes = await loginRoute(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
        },
        body: JSON.stringify({ username: studentUsername, password: 'Password123!' }),
      })
    );
    expect(okRes.status).toBe(200);
    const cookie = extractCookieHeader(okRes.headers);
    expect(cookie).toBeTruthy();

    const accountRes = await getAccountRoute(
      new Request('http://localhost:3000/api/account', {
        headers: { cookie },
      })
    );
    expect(accountRes.status).toBe(200);

    // Theme appearance preference test
    const patchThemeRes = await patchAppearanceRoute(
      new Request('http://localhost:3000/api/account/appearance', {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          cookie,
          origin: 'http://localhost:3000',
        },
        body: JSON.stringify({ theme: 'dark' }),
      })
    );
    expect(patchThemeRes.status).toBe(200);
    const getThemeRes = await getAppearanceRoute(
      new Request('http://localhost:3000/api/account/appearance', {
        headers: { cookie: 'theme=dark; ' + cookie },
      })
    );
    expect(getThemeRes.status).toBe(200);
  });

  it('T-AUTH-05 & T-AUTH-06: invalidates session on logout and rejects deactivated user', async () => {
    const loginRes = await loginRoute(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({ username: studentUsername, password: 'Password123!' }),
      })
    );
    const cookie = extractCookieHeader(loginRes.headers);

    const logoutRes = await logoutRoute(
      new Request('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: { cookie, origin: 'http://localhost:3000' },
      })
    );
    expect(logoutRes.status).toBe(200);

    const afterLogoutAccount = await getAccountRoute(
      new Request('http://localhost:3000/api/account', { headers: { cookie } })
    );
    expect(afterLogoutAccount.status).toBe(401);

    // Deactivate account and verify login denial
    await prisma.user.update({
      where: { username: studentUsername },
      data: { is_active: false },
    });

    const inactiveLoginRes = await loginRoute(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({ username: studentUsername, password: 'Password123!' }),
      })
    );
    expect(inactiveLoginRes.status).toBe(403);

    await prisma.user.update({
      where: { username: studentUsername },
      data: { is_active: true },
    });
  });

  it('T-AUTH-07 & T-AUTH-08: enforces 72h temporary password, rotation lock, and expiry rejection', async () => {
    const dbStudent = await prisma.user.findUniqueOrThrow({
      where: { username: studentUsername },
      select: { id: true },
    });

    const issued = await issueTemporaryPassword(adminActor, dbStudent.id);
    expect(issued.temporaryPassword).toHaveLength(12);

    const tempLoginRes = await loginRoute(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({
          username: studentUsername,
          password: issued.temporaryPassword,
        }),
      })
    );
    expect(tempLoginRes.status).toBe(200);
    const tempLoginJson = (await tempLoginRes.json()) as {
      data: { redirectTo: string };
    };
    expect(tempLoginJson.data.redirectTo).toBe('/account/password');
    const cookie = extractCookieHeader(tempLoginRes.headers);

    // Protected route blocked until rotation
    const blockedAccount = await getAccountRoute(
      new Request('http://localhost:3000/api/account', { headers: { cookie } })
    );
    expect(blockedAccount.status).toBe(403);
    const blockedBody = (await blockedAccount.json()) as { error: { code: string } };
    expect(blockedBody.error.code).toBe('PASSWORD_ROTATION_REQUIRED');

    // /api/auth/me remains accessible with allowPasswordRotationPending
    const meRes = await meRoute(
      new Request('http://localhost:3000/api/auth/me', { headers: { cookie } })
    );
    expect(meRes.status).toBe(200);

    // Rotate password
    const rotateRes = await updatePasswordRoute(
      new Request('http://localhost:3000/api/account/password', {
        method: 'PUT',
        headers: {
          'content-type': 'application/json',
          cookie,
          origin: 'http://localhost:3000',
        },
        body: JSON.stringify({
          current_password: issued.temporaryPassword,
          password: 'NewRotatedPass123!',
          password_confirmation: 'NewRotatedPass123!',
        }),
      })
    );
    expect(rotateRes.status).toBe(200);

    // Account route unlocked after rotation
    const unlockedAccount = await getAccountRoute(
      new Request('http://localhost:3000/api/account', { headers: { cookie } })
    );
    expect(unlockedAccount.status).toBe(200);

    // Expired temporary password rejected
    const expiredIssued = await issueTemporaryPassword(adminActor, dbStudent.id);
    await prisma.user.update({
      where: { id: dbStudent.id },
      data: { temporary_password_expires_at: new Date(Date.now() - 60_000) },
    });
    const expiredLogin = await loginRoute(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({
          username: studentUsername,
          password: expiredIssued.temporaryPassword,
        }),
      })
    );
    expect(expiredLogin.status).toBe(403);
  });

  it('creates an Admin account via createAdminAccount helper', async () => {
    const created = await createAdminAccount({
      username: adminUsername,
      password: 'AdminSecret123!',
    });
    expect(created.username).toBe(adminUsername);
    expect(created.role).toBe('admin');
  });
});

