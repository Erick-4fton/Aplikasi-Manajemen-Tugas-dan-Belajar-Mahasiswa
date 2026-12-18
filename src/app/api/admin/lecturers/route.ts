import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { readJsonBody, searchParamsToObject } from '@/lib/route-helpers';
import { createLecturer, listLecturers } from '@/modules/accounts/service';
import { requireRole } from '@/modules/auth/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await requireRole(['admin'], { headers: request.headers });
    const result = await listLecturers(session.user, searchParamsToObject(request.url));
    return createApiSuccessResponse(result.items, { meta: result.meta });
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertValidOrigin(request);
    const session = await requireRole(['admin'], { headers: request.headers });
    const body = await readJsonBody(request);
    const created = await createLecturer(session.user, body);
    return createApiSuccessResponse(created, { status: 201 });
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

