import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { requireRole } from '@/modules/auth/guard';
import { getLecturerDashboardData } from '@/modules/dashboard/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await requireRole(['guru_dosen'], { headers: request.headers });
    const data = await getLecturerDashboardData(session.user);
    return createApiSuccessResponse(data);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

