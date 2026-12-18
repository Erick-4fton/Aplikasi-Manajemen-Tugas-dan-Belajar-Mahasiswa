import { NextResponse } from 'next/server';
import type { z } from 'zod';
import { logger } from '@/lib/logger';
import { serializeBigInt } from '@/lib/serializer';
import { AuthGuardError } from '@/modules/auth/guard';

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'ACCOUNT_INACTIVE'
  | 'PASSWORD_ROTATION_REQUIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'UPSTREAM_ERROR'
  | 'UPSTREAM_TIMEOUT'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly fields?: Record<string, string[]>;

  constructor(
    status: number,
    code: ErrorCode,
    message: string,
    fields?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Data yang dikirim tidak valid.', fields?: Record<string, string[]>) {
    super(422, 'VALIDATION_ERROR', message, fields);
    this.name = 'ValidationError';
  }
}

export class UnauthenticatedError extends AppError {
  constructor(message = 'Sesi tidak valid atau telah berakhir.') {
    super(401, 'UNAUTHENTICATED', message);
    this.name = 'UnauthenticatedError';
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Anda tidak memiliki akses.') {
    super(403, 'FORBIDDEN', message);
    this.name = 'ForbiddenError';
  }
}

export class PasswordRotationRequiredError extends AppError {
  constructor(message = 'Password sementara wajib diganti.') {
    super(403, 'PASSWORD_ROTATION_REQUIRED', message);
    this.name = 'PasswordRotationRequiredError';
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Data tidak ditemukan.') {
    super(404, 'NOT_FOUND', message);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Data telah diubah pada sesi lain.') {
    super(409, 'CONFLICT', message);
    this.name = 'ConflictError';
  }
}

export class UpstreamError extends AppError {
  constructor(message = 'Layanan eksternal gagal merespons dengan valid.') {
    super(502, 'UPSTREAM_ERROR', message);
    this.name = 'UpstreamError';
  }
}

export class UpstreamTimeoutError extends AppError {
  constructor(message = 'Permintaan ke layanan eksternal melebihi batas waktu.') {
    super(504, 'UPSTREAM_TIMEOUT', message);
    this.name = 'UpstreamTimeoutError';
  }
}

export function formatZodIssues(error: z.ZodError): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const pathKey = issue.path.length > 0 ? issue.path.join('.') : '_root';
    if (!fields[pathKey]) {
      fields[pathKey] = [];
    }
    fields[pathKey].push(issue.message);
  }
  return fields;
}

/**
 * Memvalidasi input memakai skema Zod 4 dan melempar ValidationError (`422`) bila gagal.
 */
export function validateWithZod<TSchema extends z.ZodType>(
  schema: TSchema,
  input: unknown
): z.infer<TSchema> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ValidationError('Input tidak valid.', formatZodIssues(result.error));
  }
  return result.data;
}

export function createApiSuccessResponse<T>(
  data: T,
  options?: { status?: number; meta?: Record<string, unknown> }
): NextResponse {
  const body = serializeBigInt({
    data,
    ...(options?.meta ? { meta: options.meta } : {}),
  });
  return NextResponse.json(body, { status: options?.status ?? 200 });
}

export function toApiErrorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.fields ? { fields: error.fields } : {}),
        },
      },
      { status: error.status }
    );
  }

  if (error instanceof AuthGuardError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
        },
      },
      { status: error.status }
    );
  }

  logger.error('Unhandled server API error', { error });
  return NextResponse.json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Terjadi kesalahan internal pada server.',
      },
    },
    { status: 500 }
  );
}

