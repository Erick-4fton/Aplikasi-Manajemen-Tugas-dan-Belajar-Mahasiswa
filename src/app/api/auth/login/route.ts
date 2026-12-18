import { NextResponse } from 'next/server';
import { getAuth } from '@/lib/auth';
import { getServerEnv } from '@/lib/env';
import {
  createApiSuccessResponse,
  toApiErrorResponse,
  ValidationError,
  validateWithZod,
} from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import {
  buildLoginThrottleKey,
  checkLoginRateLimit,
  clearLoginRateLimit,
  extractClientIp,
  recordFailedLoginAttempt,
} from '@/lib/rate-limit';
import { getServerSession } from '@/lib/session';
import { loginSchema } from '@/modules/auth/schemas';
import { isUserRole, ROLE_HOME_PATHS } from '@/modules/auth/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function appendSetCookies(target: Headers, source: Headers): void {
  const cookies = typeof source.getSetCookie === 'function' ? source.getSetCookie() : [];
  if (cookies.length > 0) {
    for (const cookie of cookies) {
      target.append('set-cookie', cookie);
    }
    return;
  }
  const single = source.get('set-cookie');
  if (single) {
    target.append('set-cookie', single);
  }
}

export async function POST(request: Request) {
  try {
    assertValidOrigin(request);

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new ValidationError('Payload JSON tidak valid.');
    }

    const input = validateWithZod(loginSchema, rawBody);
    const clientIp = extractClientIp(request);
    const throttleKey = buildLoginThrottleKey(input.username, clientIp);

    await checkLoginRateLimit(throttleKey, 5, 60);

    const env = getServerEnv();
    const authRes = await getAuth().handler(
      new Request(`${env.BETTER_AUTH_URL}/api/auth/sign-in/username`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          username: input.username,
          password: input.password,
        }),
      })
    );

    if (!authRes.ok) {
      await recordFailedLoginAttempt(throttleKey, 60);
      const errJson = (await authRes.json().catch(() => null)) as {
        message?: string;
      } | null;

      if (authRes.status === 403) {
        return NextResponse.json(
          {
            error: {
              code: 'FORBIDDEN',
              message: errJson?.message ?? 'Akun tidak diizinkan masuk.',
            },
          },
          { status: 403 }
        );
      }

      return NextResponse.json(
        {
          error: {
            code: 'UNAUTHENTICATED',
            message: 'Username atau password tidak sesuai.',
          },
        },
        { status: 401 }
      );
    }

    await clearLoginRateLimit(throttleKey);

    const setCookies =
      typeof authRes.headers.getSetCookie === 'function'
        ? authRes.headers.getSetCookie()
        : authRes.headers.get('set-cookie')
          ? [authRes.headers.get('set-cookie')!]
          : [];
    const cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ');
    const session = cookieHeader
      ? await getServerSession(new Headers({ cookie: cookieHeader }))
      : null;

    const authBody = (await authRes.json().catch(() => ({}))) as {
      user?: {
        id?: string;
        username?: string;
        role?: string;
        must_change_password?: boolean;
      };
    };

    const role = session?.user.role ?? (isUserRole(authBody.user?.role) ? authBody.user.role : 'mahasiswa');
    const mustChangePassword =
      session?.user.mustChangePassword ?? Boolean(authBody.user?.must_change_password);
    const redirectTo = mustChangePassword ? '/account/password' : ROLE_HOME_PATHS[role];

    const response = createApiSuccessResponse(
      {
        user: session?.user ?? authBody.user ?? null,
        redirectTo,
      },
      { status: 200 }
    );
    appendSetCookies(response.headers, authRes.headers);
    return response;
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

