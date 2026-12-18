import { getAuth } from '@/lib/auth';
import { getServerEnv } from '@/lib/env';
import {
  createApiSuccessResponse,
  toApiErrorResponse,
  ValidationError,
} from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { registerStudent } from '@/modules/auth/service';
import { ROLE_HOME_PATHS } from '@/modules/auth/types';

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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError('Payload JSON tidak valid.');
    }

    const created = await registerStudent(body);
    const password =
      body && typeof body === 'object' && 'password' in body
        ? String((body as { password: unknown }).password)
        : '';

    const env = getServerEnv();
    const signInRes = await getAuth().handler(
      new Request(`${env.BETTER_AUTH_URL}/api/auth/sign-in/username`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          username: created.user.username,
          password,
        }),
      })
    );

    const response = createApiSuccessResponse(
      {
        user: created.user,
        redirectTo: ROLE_HOME_PATHS.mahasiswa,
      },
      { status: 201 }
    );

    if (signInRes.ok) {
      appendSetCookies(response.headers, signInRes.headers);
    }

    return response;
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

