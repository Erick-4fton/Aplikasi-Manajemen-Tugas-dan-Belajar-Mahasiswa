import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ValidationError, validateWithZod } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { hashPassword, isTemporaryPasswordExpired, verifyPassword } from '@/lib/password';
import { buildAdapterDatabaseUrl } from '@/lib/prisma';
import { parseBigIntId, serializeBigInt } from '@/lib/serializer';
import { formatJakartaDate, getJakartaDayUtcRange } from '@/lib/timezone';
import { AuthGuardError } from '@/modules/auth/guard';
import { assertPolicy, userAccountPolicy } from '@/modules/auth/policy';
import { buildPaginationMeta, paginationQuerySchema } from '@/modules/shared/types';
import { buildTestUser } from '../helpers/factories';

describe('Phase 2 Foundation Unit Tests', () => {
  it('serializes BigInt and Date recursively and parses positive BigInt IDs', () => {
    const createdAt = new Date('2026-11-29T02:00:00.000Z');
    const serialized = serializeBigInt({
      id: BigInt('9007199254740993'),
      nested: [{ refId: BigInt(7), createdAt }],
    });

    expect(serialized).toEqual({
      id: '9007199254740993',
      nested: [{ refId: '7', createdAt: '2026-11-29T02:00:00.000Z' }],
    });

    expect(parseBigIntId('42')).toBe(BigInt(42));
    expect(parseBigIntId(BigInt(15))).toBe(BigInt(15));
    expect(parseBigIntId('0')).toBeNull();
    expect(parseBigIntId('-5')).toBeNull();
    expect(parseBigIntId('abc')).toBeNull();
  });

  it('appends allowPublicKeyRetrieval=true only for local non-TLS dev URLs', () => {
    const devUrl = buildAdapterDatabaseUrl(
      'mysql://app:pass@127.0.0.1:3308/db_manajemen_akademik',
      'development'
    );
    expect(devUrl).toContain('allowPublicKeyRetrieval=true');

    const prodUrl = buildAdapterDatabaseUrl(
      'mysql://app:pass@127.0.0.1:3308/db_manajemen_akademik',
      'production'
    );
    expect(prodUrl).not.toContain('allowPublicKeyRetrieval=true');
  });

  it('hashes and verifies bcrypt $2b$12$ and legacy $2y$12$ formats', async () => {
    const hash = await hashPassword('SecretPass123!');
    expect(hash.startsWith('$2b$12$')).toBe(true);
    expect(await verifyPassword({ hash, password: 'SecretPass123!' })).toBe(true);
    expect(await verifyPassword({ hash, password: 'wrong' })).toBe(false);

    // Simulasi prefix $2y$ dari PHP/Laravel
    const phpPrefixHash = hash.replace(/^\$2b\$/, '$2y$');
    expect(await verifyPassword({ hash: phpPrefixHash, password: 'SecretPass123!' })).toBe(true);
  });

  it('evaluates temporary password expiration deterministically', () => {
    const now = new Date('2026-11-29T05:00:00.000Z');
    expect(isTemporaryPasswordExpired(null, now)).toBe(false);
    expect(isTemporaryPasswordExpired(new Date('2026-11-29T04:59:59.000Z'), now)).toBe(true);
    expect(isTemporaryPasswordExpired(new Date('2026-11-29T05:00:01.000Z'), now)).toBe(false);
  });

  it('validates payloads via Zod 4 and throws 422 ValidationError with field map', () => {
    const schema = z.object({
      judul: z.string().min(3, 'Judul minimal 3 karakter'),
      durasi_menit: z.coerce.number().int().positive('Durasi wajib > 0'),
    });

    const valid = validateWithZod(schema, { judul: 'Belajar Prisma', durasi_menit: '45' });
    expect(valid).toEqual({ judul: 'Belajar Prisma', durasi_menit: 45 });

    expect(() => validateWithZod(schema, { judul: 'A', durasi_menit: 0 })).toThrow(
      ValidationError
    );

    const pagination = validateWithZod(paginationQuerySchema, { page: '2', limit: '10' });
    expect(pagination).toEqual({ page: 2, limit: 10 });
    expect(buildPaginationMeta(2, 10, 25)).toEqual({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
    });
  });

  it('computes Asia/Jakarta calendar dates and UTC H-1 ranges accurately', () => {
    // 2026-11-29T18:30:00Z = 2026-11-30 01:30 WIB
    const utcInstant = new Date('2026-11-29T18:30:00.000Z');
    expect(formatJakartaDate(utcInstant)).toBe('2026-11-30');

    const hMinusOneRange = getJakartaDayUtcRange(1, utcInstant);
    expect(hMinusOneRange.dateKeyWib).toBe('2026-12-01');
    expect(hMinusOneRange.startUtc.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    expect(hMinusOneRange.endUtc.toISOString()).toBe('2026-12-01T17:00:00.000Z');
  });

  it('redacts secrets and passwords in structured logs', () => {
    const spy = vi.spyOn(console, 'info').mockImplementation(() => {});
    logger.info('Auth attempt', {
      username: 'mhs1',
      password: 'plain-password',
      nested: { token: 'secret-token', newPassword: 'abc' },
    });

    expect(spy).toHaveBeenCalledTimes(1);
    const loggedJson = JSON.parse(String(spy.mock.calls[0]?.[0])) as {
      context: { username: string; password: string; nested: { token: string; newPassword: string } };
    };
    expect(loggedJson.context.username).toBe('mhs1');
    expect(loggedJson.context.password).toBe('[REDACTED]');
    expect(loggedJson.context.nested.token).toBe('[REDACTED]');
    expect(loggedJson.context.nested.newPassword).toBe('[REDACTED]');
    spy.mockRestore();
  });

  it('enforces REC-12 404 cross-user policy and 403 role denial', () => {
    const student = buildTestUser({ id: BigInt(2), role: 'mahasiswa' });
    const admin = buildTestUser({ id: BigInt(3), role: 'admin' });

    expect(() => assertPolicy(userAccountPolicy.viewSelf(student, BigInt(2)))).not.toThrow();

    try {
      assertPolicy(userAccountPolicy.viewSelf(student, BigInt(999)));
      expect.unreachable('Expected 404 AuthGuardError');
    } catch (error) {
      expect(error).toBeInstanceOf(AuthGuardError);
      expect((error as AuthGuardError).status).toBe(404);
    }

    try {
      assertPolicy(userAccountPolicy.manageAccounts(student));
      expect.unreachable('Expected 403 AuthGuardError');
    } catch (error) {
      expect(error).toBeInstanceOf(AuthGuardError);
      expect((error as AuthGuardError).status).toBe(403);
    }

    expect(() => assertPolicy(userAccountPolicy.manageAccounts(admin))).not.toThrow();
  });
});
