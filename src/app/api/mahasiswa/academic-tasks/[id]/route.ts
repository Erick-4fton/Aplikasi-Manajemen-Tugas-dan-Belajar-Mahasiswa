import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { parseRouteBigIntId } from '@/lib/route-helpers';
import { getAcademicTaskForStudent } from '@/modules/academic-tasks/service';
import { requireRole } from '@/modules/auth/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    const taskId = await parseRouteBigIntId(context.params);
    const detail = await getAcademicTaskForStudent(session.user, taskId);
    return createApiSuccessResponse(detail);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

