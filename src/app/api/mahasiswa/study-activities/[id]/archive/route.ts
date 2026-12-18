import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId } from '@/lib/route-helpers';
import { requireRole } from '@/modules/auth/guard';
import { archiveStudyActivity } from '@/modules/study-activities/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertValidOrigin(request);
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    const activityId = await parseRouteBigIntId(context.params);
    const archived = await archiveStudyActivity(session.user, activityId);
    return createApiSuccessResponse(archived);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

