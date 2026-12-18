import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId } from '@/lib/route-helpers';
import { archiveLecturer } from '@/modules/accounts/service';
import { requireRole } from '@/modules/auth/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertValidOrigin(request);
    const session = await requireRole(['admin'], { headers: request.headers });
    const lecturerId = await parseRouteBigIntId(context.params);
    const archived = await archiveLecturer(session.user, lecturerId);
    return createApiSuccessResponse(archived);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

