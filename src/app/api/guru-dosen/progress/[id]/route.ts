import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId, readJsonBody } from '@/lib/route-helpers';
import { correctAcademicProgressByLecturer } from '@/modules/academic-tasks/service';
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
    const progressId = await parseRouteBigIntId(context.params);
    const body = await readJsonBody(request);
    const corrected = await correctAcademicProgressByLecturer(
      session.user,
      progressId,
      body
    );
    return createApiSuccessResponse(corrected);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

