import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { checkApiRateLimit } from '@/lib/rate-limit';
import { requireRole } from '@/modules/auth/guard';
import { getStudentStudyRecommendations } from '@/modules/integrations/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    await checkApiRateLimit(`api:study_rec:${session.user.id.toString()}`, 30, 60);

    const url = new URL(request.url);
    const data = await getStudentStudyRecommendations(session.user, {
      year: url.searchParams.get('year') ?? undefined,
      days: url.searchParams.get('days') ?? undefined,
    });

    return createApiSuccessResponse(data);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

