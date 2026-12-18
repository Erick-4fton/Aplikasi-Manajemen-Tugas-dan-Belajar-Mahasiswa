import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { parseRouteBigIntId } from '@/lib/route-helpers';
import { requireRole } from '@/modules/auth/guard';
import { getCourseForStudent } from '@/modules/courses/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    const courseId = await parseRouteBigIntId(context.params);
    const detail = await getCourseForStudent(session.user, courseId);
    return createApiSuccessResponse(detail);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

