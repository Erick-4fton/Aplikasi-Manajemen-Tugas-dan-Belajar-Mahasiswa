import {
  createApiSuccessResponse,
  toApiErrorResponse,
  validateWithZod,
} from '@/lib/errors';
import {
  extractBearerToken,
  revokeAccessToken,
  revokeRefreshToken,
  verifyJwtToken,
} from '@/lib/jwt';
import { jwtLogoutSchema } from '@/modules/auth/schemas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    let revokedAccess = false;
    let revokedRefresh = false;

    const bearer = extractBearerToken(request.headers);
    if (bearer) {
      const accessPayload = verifyJwtToken(bearer, 'access');
      if (accessPayload) {
        await revokeAccessToken(accessPayload.jti, accessPayload.exp);
        revokedAccess = true;
      }
    }

    const rawText = await request.text();
    if (rawText.trim().length > 0) {
      const parsed = JSON.parse(rawText) as unknown;
      const input = validateWithZod(jwtLogoutSchema, parsed);
      if (input.refreshToken) {
        const refreshPayload = verifyJwtToken(input.refreshToken, 'refresh');
        if (refreshPayload) {
          await revokeRefreshToken(refreshPayload.jti);
          revokedRefresh = true;
        }
      }
    }

    return createApiSuccessResponse(
      {
        loggedOut: true,
        revokedAccess,
        revokedRefresh,
      },
      { status: 200 }
    );
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

