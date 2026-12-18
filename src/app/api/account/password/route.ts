import {
  createApiSuccessResponse,
  toApiErrorResponse,
  ValidationError,
} from '@/lib/errors';
import { assertValidOrigin } from '@/lib/origin';
import { requireAuth } from '@/modules/auth/guard';
import { updateOwnPassword } from '@/modules/auth/service';
import { ROLE_HOME_PATHS } from '@/modules/auth/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PUT(request: Request) {
  try {
    assertValidOrigin(request);

    const session = await requireAuth({
      headers: request.headers,
      allowPasswordRotationPending: true,
    });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError('Payload JSON tidak valid.');
    }

    const result = await updateOwnPassword(session.user, body);
    return createApiSuccessResponse({
      ...result,
      redirectTo: ROLE_HOME_PATHS[session.user.role],
    });
  } catch (error) {
    return toApiErrorResponse(error);
  }
}

