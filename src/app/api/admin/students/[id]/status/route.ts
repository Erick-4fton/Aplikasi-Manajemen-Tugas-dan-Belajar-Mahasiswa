import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId, readJsonBody } from '@/lib/route-helpers';
import { updateStudentStatus } from '@/modules/accounts/service';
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
    const studentId = await parseRouteBigIntId(context.params);
    const body = await readJsonBody(request);
    const updated = await updateStudentStatus(session.user, studentId, body);
    return createApiSuccessResponse(updated);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

