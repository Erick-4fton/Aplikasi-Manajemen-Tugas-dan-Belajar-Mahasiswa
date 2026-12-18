import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId, readJsonBody } from '@/lib/route-helpers';
import { requireRole } from '@/modules/auth/guard';
import { updateEnrollmentStatus } from '@/modules/enrollments/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertValidOrigin(request);
    const session = await requireRole(['admin'], { headers: request.headers });
    const enrollmentId = await parseRouteBigIntId(context.params);
    const body = await readJsonBody(request);
    const updated = await updateEnrollmentStatus(session.user, enrollmentId, body);
    return createApiSuccessResponse(updated);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

