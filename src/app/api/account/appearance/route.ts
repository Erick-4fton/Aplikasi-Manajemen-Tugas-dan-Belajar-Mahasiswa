import { getServerEnv } from '@/lib/env';
import {
  createApiSuccessResponse,
  toApiErrorResponse,
  ValidationError,
  validateWithZod,
} from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { resolveThemeMode, THEME_COOKIE_NAME } from '@/lib/theme';
import { requireAuth } from '@/modules/auth/guard';
import { appearanceSchema } from '@/modules/auth/schemas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function readThemeFromCookieHeader(cookieHeader: string | null): 'light' | 'dark' {
  if (!cookieHeader) {
    return 'light';
  }
  const cookies = cookieHeader.split(';');
  for (const part of cookies) {
    const [rawKey, rawVal] = part.trim().split('=');
    if (rawKey === THEME_COOKIE_NAME) {
      return resolveThemeMode(rawVal);
    }
  }
  return 'light';
}

export async function GET(request: Request) {
  try {
    await requireAuth({
      headers: request.headers,
      allowPasswordRotationPending: true,
    });
    const theme = readThemeFromCookieHeader(request.headers.get('cookie'));
    return createApiSuccessResponse({ theme });
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertValidOrigin(request);

    await requireAuth({
      headers: request.headers,
      allowPasswordRotationPending: true,
    });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError('Payload JSON tidak valid.');
    }

    const input = validateWithZod(appearanceSchema, body);
    const response = createApiSuccessResponse({ theme: input.theme });

    response.cookies.set(THEME_COOKIE_NAME, input.theme, {
      path: '/',
      maxAge: 31536000,
      sameSite: 'lax',
      secure: getServerEnv().NODE_ENV === 'production',
    });

    return response;
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

