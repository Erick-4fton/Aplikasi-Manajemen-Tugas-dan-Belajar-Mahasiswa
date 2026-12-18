import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { requireRole } from '@/modules/auth/guard';
import { getAdminDashboardData } from '@/modules/dashboard/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await requireRole(['admin'], { headers: request.headers });
    const data = await getAdminDashboardData(session.user);
    return createApiSuccessResponse(data);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

