import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { searchParamsToObject } from '@/lib/route-helpers';
import { requireRole } from '@/modules/auth/guard';
import { listStudentTasks } from '@/modules/personal-tasks/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    const result = await listStudentTasks(session.user, searchParamsToObject(request.url));
    return createApiSuccessResponse(
      {
        personalTasks: result.personalTasks,
        academicTasks: result.academicTasks,
      },
      { meta: result.meta }
    );
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

