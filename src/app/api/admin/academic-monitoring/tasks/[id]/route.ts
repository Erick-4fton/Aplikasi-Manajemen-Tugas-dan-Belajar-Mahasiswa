import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { parseRouteBigIntId, searchParamsToObject } from '@/lib/route-helpers';
import { getAcademicMonitoringTaskDetail } from '@/modules/academic-tasks/service';
import { requireRole } from '@/modules/auth/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(['admin'], { headers: request.headers });
    const taskId = await parseRouteBigIntId(context.params);
    const detail = await getAcademicMonitoringTaskDetail(
      session.user,
      taskId,
      searchParamsToObject(request.url)
    );
    return createApiSuccessResponse(
      { task: detail.task, progress: detail.progress },
      { meta: detail.meta }
    );
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

