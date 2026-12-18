import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { requireAuth } from '@/modules/auth/guard';
import { markAllNotificationsRead } from '@/modules/notifications/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request: Request) {
  try {
    assertValidOrigin(request);
    const session = await requireAuth({ headers: request.headers });
    const result = await markAllNotificationsRead(session.user);
    return createApiSuccessResponse(result);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

