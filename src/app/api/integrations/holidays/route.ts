import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { checkApiRateLimit } from '@/lib/rate-limit';
import { requireAuth } from '@/modules/auth/guard';
import { getIndonesianPublicHolidays } from '@/modules/integrations/holidays';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await requireAuth({ headers: request.headers });
    await checkApiRateLimit(`api:holidays:${session.user.id.toString()}`, 30, 60);

    const url = new URL(request.url);
    const data = await getIndonesianPublicHolidays({
      year: url.searchParams.get('year') ?? undefined,
      refresh: url.searchParams.get('refresh') ?? undefined,
    });

    return createApiSuccessResponse(data);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

