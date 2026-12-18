import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { parseRouteBigIntId } from '@/lib/route-helpers';
import { getCourseProgressOverviewForLecturer } from '@/modules/academic-tasks/service';
import { requireRole } from '@/modules/auth/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(['guru_dosen'], { headers: request.headers });
    const courseId = await parseRouteBigIntId(context.params);
    const overview = await getCourseProgressOverviewForLecturer(session.user, courseId);
    return createApiSuccessResponse(overview);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

