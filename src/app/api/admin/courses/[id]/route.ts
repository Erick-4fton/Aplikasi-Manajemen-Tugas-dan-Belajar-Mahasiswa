import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { parseRouteBigIntId, readJsonBody } from '@/lib/route-helpers';
import { requireRole } from '@/modules/auth/guard';
import { getCourseForAdmin, updateCourseByAdmin } from '@/modules/courses/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(['admin'], { headers: request.headers });
    const courseId = await parseRouteBigIntId(context.params);
    const course = await getCourseForAdmin(session.user, courseId);
    return createApiSuccessResponse(course);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertValidOrigin(request);
    const session = await requireRole(['admin'], { headers: request.headers });
    const courseId = await parseRouteBigIntId(context.params);
    const body = await readJsonBody(request);
    const updated = await updateCourseByAdmin(session.user, courseId, body);
    return createApiSuccessResponse(updated);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

