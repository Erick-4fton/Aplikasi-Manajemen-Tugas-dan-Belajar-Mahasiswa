import { getAuth } from '@/lib/auth';
import { revokeUserSessions } from '@/lib/auth-prisma-bridge';
import { getServerEnv } from '@/lib/env';
import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { getServerSession } from '@/lib/session';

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

    const session = await getServerSession(request.headers);
    if (session) {
      await revokeUserSessions(session.user.id);
    }

    const env = getServerEnv();
    const cookieHeader = request.headers.get('cookie') ?? '';
    const signOutRes = await getAuth().handler(
      new Request(`${env.BETTER_AUTH_URL}/api/auth/sign-out`, {
        method: 'POST',
        headers: {
          ...(cookieHeader ? { cookie: cookieHeader } : {}),
          origin: env.BETTER_AUTH_URL,
        },
      })
    );

    const response = createApiSuccessResponse(
      {
        loggedOut: true,
        redirectTo: '/login',
      },
      { status: 200 }
    );
    appendSetCookies(response.headers, signOutRes.headers);
    return response;
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

