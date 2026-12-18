import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { searchParamsToObject } from '@/lib/route-helpers';
import { listStudents } from '@/modules/accounts/service';
import { requireRole } from '@/modules/auth/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await requireRole(['admin'], { headers: request.headers });
    const result = await listStudents(session.user, searchParamsToObject(request.url));
    return createApiSuccessResponse(result.items, { meta: result.meta });
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

