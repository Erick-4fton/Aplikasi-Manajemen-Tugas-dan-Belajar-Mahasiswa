import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { getServerEnv } from '@/lib/env';
import { redis } from '@/lib/redis';
import type { UserRole } from '@/modules/auth/types';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 menit
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 hari

export type JwtTokenType = 'access' | 'refresh';

export interface JwtPayload {
  sub: string;
  username: string;
  role: UserRole;
  type: JwtTokenType;
  jti: string;
  iat: number;
  exp: number;
  iss: string;
}

export interface IssuedJwtPair {
  tokenType: 'Bearer';
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresIn: number;
}

const globalForJwtMemory = globalThis as unknown as {
  __jwtRevokedStore?: Map<string, number>;
  __jwtRefreshStore?: Map<string, { userId: string; expiresAtMs: number }>;
};

function getRevokedMemoryStore(): Map<string, number> {
  if (!globalForJwtMemory.__jwtRevokedStore) {
    globalForJwtMemory.__jwtRevokedStore = new Map();
  }
  return globalForJwtMemory.__jwtRevokedStore;
}

function getRefreshMemoryStore(): Map<string, { userId: string; expiresAtMs: number }> {
  if (!globalForJwtMemory.__jwtRefreshStore) {
    globalForJwtMemory.__jwtRefreshStore = new Map();
  }
  return globalForJwtMemory.__jwtRefreshStore;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signSegment(unsignedToken: string, secret: string): string {
  return createHmac('sha256', secret).update(unsignedToken).digest('base64url');
}

function getSigningSecret(): string {
  return getServerEnv().BETTER_AUTH_SECRET;
}

function getIssuer(): string {
  return getServerEnv().APP_URL;
}

export function signJwtToken(
  claims: {
    sub: string;
    username: string;
    role: UserRole;
    type: JwtTokenType;
    jti?: string;
  },
  ttlSeconds: number,
  nowSeconds = Math.floor(Date.now() / 1000)
): { token: string; payload: JwtPayload } {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload: JwtPayload = {
    sub: claims.sub,
    username: claims.username,
    role: claims.role,
    type: claims.type,
    jti: claims.jti ?? randomUUID(),
    iat: nowSeconds,
    exp: nowSeconds + ttlSeconds,
    iss: getIssuer(),
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const unsigned = `${header}.${encodedPayload}`;
  const signature = signSegment(unsigned, getSigningSecret());
  return {
    token: `${unsigned}.${signature}`,
    payload,
  };
}

export function verifyJwtToken(
  token: string,
  expectedType?: JwtTokenType,
  nowSeconds = Math.floor(Date.now() / 1000)
): JwtPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) {
    return null;
  }

  try {
    const header = JSON.parse(base64UrlDecode(headerB64)) as { alg?: string; typ?: string };
    if (header.alg !== 'HS256' || header.typ !== 'JWT') {
      return null;
    }

    const expectedSig = signSegment(`${headerB64}.${payloadB64}`, getSigningSecret());
    const actualBuf = Buffer.from(sigB64);
    const expectedBuf = Buffer.from(expectedSig);
    if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) {
      return null;
    }

    const payload = JSON.parse(base64UrlDecode(payloadB64)) as JwtPayload;
    if (
      !payload.sub ||
      !payload.username ||
      !payload.role ||
      !payload.jti ||
      typeof payload.exp !== 'number' ||
      typeof payload.iat !== 'number'
    ) {
      return null;
    }

    if (expectedType && payload.type !== expectedType) {
      return null;
    }

    if (payload.exp <= nowSeconds) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export function extractBearerToken(headersInput: Headers): string | null {
  const authHeader = headersInput.get('authorization');
  if (!authHeader) {
    return null;
  }
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match?.[1]?.trim() || null;
}

function refreshKey(jti: string): string {
  return `jwt:refresh:${jti}`;
}

function revokeKey(jti: string): string {
  return `jwt:revoked:${jti}`;
}

export async function issueJwtTokenPair(user: {
  id: bigint | string;
  username: string;
  role: UserRole;
}): Promise<IssuedJwtPair> {
  const sub = user.id.toString();
  const access = signJwtToken(
    { sub, username: user.username, role: user.role, type: 'access' },
    ACCESS_TOKEN_TTL_SECONDS
  );
  const refresh = signJwtToken(
    { sub, username: user.username, role: user.role, type: 'refresh' },
    REFRESH_TOKEN_TTL_SECONDS
  );

  try {
    await redis.set(refreshKey(refresh.payload.jti), sub, 'EX', REFRESH_TOKEN_TTL_SECONDS);
  } catch {
    getRefreshMemoryStore().set(refresh.payload.jti, {
      userId: sub,
      expiresAtMs: Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000,
    });
  }

  return {
    tokenType: 'Bearer',
    accessToken: access.token,
    refreshToken: refresh.token,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    refreshExpiresIn: REFRESH_TOKEN_TTL_SECONDS,
  };
}

export async function isRefreshTokenActive(jti: string, userId: string): Promise<boolean> {
  try {
    const stored = await redis.get(refreshKey(jti));
    return stored === userId;
  } catch {
    const entry = getRefreshMemoryStore().get(jti);
    return Boolean(entry && entry.userId === userId && entry.expiresAtMs > Date.now());
  }
}

export async function revokeRefreshToken(jti: string): Promise<void> {
  getRefreshMemoryStore().delete(jti);
  try {
    await redis.del(refreshKey(jti));
  } catch {
    // Fallback aman bila Redis tidak tersedia
  }
}

export async function revokeAccessToken(jti: string, expSeconds: number): Promise<void> {
  const remainingTtl = Math.max(1, expSeconds - Math.floor(Date.now() / 1000));
  getRevokedMemoryStore().set(jti, Date.now() + remainingTtl * 1000);
  try {
    await redis.set(revokeKey(jti), '1', 'EX', remainingTtl);
  } catch {
    // Fallback aman bila Redis tidak tersedia
  }
}

export async function isAccessTokenRevoked(jti: string): Promise<boolean> {
  try {
    const val = await redis.get(revokeKey(jti));
    if (val === '1') {
      return true;
    }
  } catch {
    // Cek fallback in-memory di bawah
  }
  const expiresAtMs = getRevokedMemoryStore().get(jti);
  if (!expiresAtMs) {
    return false;
  }
  if (expiresAtMs <= Date.now()) {
    getRevokedMemoryStore().delete(jti);
    return false;
  }
  return true;
}

