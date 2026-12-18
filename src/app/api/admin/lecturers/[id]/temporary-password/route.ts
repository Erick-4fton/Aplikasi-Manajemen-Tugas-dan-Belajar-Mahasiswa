import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId } from '@/lib/route-helpers';
import { issueLecturerTemporaryPassword } from '@/modules/accounts/service';
import { requireRole } from '@/modules/auth/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertValidOrigin(request);
    const session = await requireRole(['admin'], { headers: request.headers });
    const lecturerId = await parseRouteBigIntId(context.params);
    const issued = await issueLecturerTemporaryPassword(session.user, lecturerId);
    return createApiSuccessResponse(issued);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

