import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { requireAuth } from '@/modules/auth/guard';
import { getAccountProfile } from '@/modules/auth/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await requireAuth({ headers: request.headers });
    const profile = await getAccountProfile(session.user);
    return createApiSuccessResponse(profile);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

