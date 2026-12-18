import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId } from '@/lib/route-helpers';
import { requireRole } from '@/modules/auth/guard';
import { archiveCourse } from '@/modules/courses/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertValidOrigin(request);
    const session = await requireRole(['admin'], { headers: request.headers });
    const courseId = await parseRouteBigIntId(context.params);
    const archived = await archiveCourse(session.user, courseId);
    return createApiSuccessResponse(archived);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

