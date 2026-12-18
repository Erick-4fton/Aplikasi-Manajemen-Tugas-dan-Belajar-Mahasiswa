import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId, readJsonBody } from '@/lib/route-helpers';
import { requireRole } from '@/modules/auth/guard';
import {
  getPersonalTaskById,
  updatePersonalTask,
} from '@/modules/personal-tasks/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    const taskId = await parseRouteBigIntId(context.params);
    const task = await getPersonalTaskById(session.user, taskId);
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
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    const taskId = await parseRouteBigIntId(context.params);
    const body = await readJsonBody(request);
    const updated = await updatePersonalTask(session.user, taskId, body);
    return createApiSuccessResponse(updated);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

