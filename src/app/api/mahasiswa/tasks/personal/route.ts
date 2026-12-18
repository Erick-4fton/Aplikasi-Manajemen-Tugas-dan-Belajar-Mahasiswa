import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { readJsonBody } from '@/lib/route-helpers';
import { requireRole } from '@/modules/auth/guard';
import { createPersonalTask } from '@/modules/personal-tasks/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    assertValidOrigin(request);
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    const body = await readJsonBody(request);
    const created = await createPersonalTask(session.user, body);
    return createApiSuccessResponse(created, { status: 201 });
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

