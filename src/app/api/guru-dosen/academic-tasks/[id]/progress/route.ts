import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { parseRouteBigIntId, searchParamsToObject } from '@/lib/route-helpers';
import { listTaskProgressForLecturer } from '@/modules/academic-tasks/service';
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
    const result = await listTaskProgressForLecturer(
      session.user,
      taskId,
      searchParamsToObject(request.url)
    );
    return createApiSuccessResponse(
      {
        task: result.task,
        items: result.items,
        statuses: result.statuses,
      },
      { meta: result.meta }
    );
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

