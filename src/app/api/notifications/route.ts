import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { searchParamsToObject } from '@/lib/route-helpers';
import { requireAuth } from '@/modules/auth/guard';
import { listNotificationsForUser } from '@/modules/notifications/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await requireAuth({ headers: request.headers });
    const result = await listNotificationsForUser(
      session.user,
      searchParamsToObject(request.url)
    );
    return createApiSuccessResponse(result.items, {
      meta: {
        ...result.meta,
        unreadCount: result.unreadCount,
      },
    });
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

