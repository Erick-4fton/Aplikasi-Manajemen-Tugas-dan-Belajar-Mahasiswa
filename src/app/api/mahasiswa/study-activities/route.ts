import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { readJsonBody, searchParamsToObject } from '@/lib/route-helpers';
import { requireRole } from '@/modules/auth/guard';
import {
  createStudyActivity,
  listStudyActivities,
} from '@/modules/study-activities/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    const result = await listStudyActivities(
      session.user,
      searchParamsToObject(request.url)
    );
    return createApiSuccessResponse(result.items, { meta: result.meta });
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertValidOrigin(request);
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    const body = await readJsonBody(request);
    const created = await createStudyActivity(session.user, body);
    return createApiSuccessResponse(created, { status: 201 });
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

