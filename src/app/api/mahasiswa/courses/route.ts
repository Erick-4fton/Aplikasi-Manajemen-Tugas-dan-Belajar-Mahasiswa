import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { searchParamsToObject } from '@/lib/route-helpers';
import { requireRole } from '@/modules/auth/guard';
import { listCoursesForStudent } from '@/modules/courses/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    const result = await listCoursesForStudent(
      session.user,
      searchParamsToObject(request.url)
    );
    return createApiSuccessResponse(result.items, { meta: result.meta });
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

