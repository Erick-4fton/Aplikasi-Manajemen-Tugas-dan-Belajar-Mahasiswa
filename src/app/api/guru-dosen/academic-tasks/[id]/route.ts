import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId, readJsonBody } from '@/lib/route-helpers';
import {
  getAcademicTaskForLecturer,
  updateAcademicTask,
} from '@/modules/academic-tasks/service';
import { requireRole } from '@/modules/auth/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(['guru_dosen'], { headers: request.headers });
    const taskId = await parseRouteBigIntId(context.params);
    const task = await getAcademicTaskForLecturer(session.user, taskId);
    return createApiSuccessResponse(task);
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
    const session = await requireRole(['guru_dosen'], { headers: request.headers });
    const taskId = await parseRouteBigIntId(context.params);
    const body = await readJsonBody(request);
    const updated = await updateAcademicTask(session.user, taskId, body);
    return createApiSuccessResponse(updated);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

