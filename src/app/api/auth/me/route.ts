import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { requireAuth } from '@/modules/auth/guard';
import { ROLE_HOME_PATHS } from '@/modules/auth/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await requireAuth({
      headers: request.headers,
      allowPasswordRotationPending: true,
    });

    const redirectTo = session.user.mustChangePassword
      ? '/account/password'
      : ROLE_HOME_PATHS[session.user.role];

    return createApiSuccessResponse({
      user: session.user,
      redirectTo,
    });
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

