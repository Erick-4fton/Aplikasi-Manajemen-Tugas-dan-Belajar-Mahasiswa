import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId } from '@/lib/route-helpers';
import { closeAcademicTask } from '@/modules/academic-tasks/service';
import { requireRole } from '@/modules/auth/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertValidOrigin(request);
    const session = await requireRole(['guru_dosen'], { headers: request.headers });
    const taskId = await parseRouteBigIntId(context.params);
    const closed = await closeAcademicTask(session.user, taskId);
    return createApiSuccessResponse(closed);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

