import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId, readJsonBody } from '@/lib/route-helpers';
import { requireRole } from '@/modules/auth/guard';
import {
  getStudyActivityById,
  updateStudyActivity,
} from '@/modules/study-activities/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    const activityId = await parseRouteBigIntId(context.params);
    const activity = await getStudyActivityById(session.user, activityId);
    return createApiSuccessResponse(activity);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertValidOrigin(request);
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    const activityId = await parseRouteBigIntId(context.params);
    const body = await readJsonBody(request);
    const updated = await updateStudyActivity(session.user, activityId, body);
    return createApiSuccessResponse(updated);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

