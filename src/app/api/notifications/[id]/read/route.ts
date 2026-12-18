import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId } from '@/lib/route-helpers';
import { requireAuth } from '@/modules/auth/guard';
import { markNotificationRead } from '@/modules/notifications/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertValidOrigin(request);
    const session = await requireAuth({ headers: request.headers });
    const notificationId = await parseRouteBigIntId(context.params);
    const updated = await markNotificationRead(session.user, notificationId);
    return createApiSuccessResponse(updated);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

