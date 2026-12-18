import { createApiSuccessResponse, toApiErrorResponse } from '@/lib/errors';
import { requireRole } from '@/modules/auth/guard';
import { getStudentDashboardData } from '@/modules/dashboard/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await requireRole(['mahasiswa'], { headers: request.headers });
    const data = await getStudentDashboardData(session.user);
    return createApiSuccessResponse(data);
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

