import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId, readJsonBody } from '@/lib/route-helpers';
import { getLecturerById, updateLecturerName } from '@/modules/accounts/service';
import { requireRole } from '@/modules/auth/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(['admin'], { headers: request.headers });
    const lecturerId = await parseRouteBigIntId(context.params);
    const lecturer = await getLecturerById(session.user, lecturerId);
    return createApiSuccessResponse(lecturer);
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
    const session = await requireRole(['admin'], { headers: request.headers });
    const lecturerId = await parseRouteBigIntId(context.params);
    const body = await readJsonBody(request);
    const updated = await updateLecturerName(session.user, lecturerId, body);
    return createApiSuccessResponse(updated);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

