import { describe, expect, it } from 'vitest';
import { extractBearerToken, signJwtToken, verifyJwtToken } from '@/lib/jwt';
import { jwtRefreshSchema } from '@/modules/auth/schemas';

describe('JWT Core Signing, Verification & Bearer Extraction', () => {
  it('signs and verifies access and refresh tokens with strict type checking', () => {
    const now = 1_760_000_000;
    const { token: accessToken, payload } = signJwtToken(
      { sub: '2', username: 'mhs1', role: 'mahasiswa', type: 'access' },
      900,
      now
    );

    expect(payload.iss).toBeTruthy();
    const verified = verifyJwtToken(accessToken, 'access', now + 60);
    expect(verified).not.toBeNull();
    expect(verified?.sub).toBe('2');
    expect(verified?.username).toBe('mhs1');
    expect(verified?.role).toBe('mahasiswa');

    // Access token must be rejected when refresh type is expected
    expect(verifyJwtToken(accessToken, 'refresh', now + 60)).toBeNull();
  });

  it('rejects tampered or expired JWT tokens', () => {
    const now = 1_760_000_000;
    const { token } = signJwtToken(
      { sub: '2', username: 'mhs1', role: 'mahasiswa', type: 'access' },
      60,
      now
    );

    expect(verifyJwtToken(token, 'access', now + 60)).toBeNull();
    const parts = token.split('.');
    const tampered = `${parts[0]}.${parts[1]}.tampered_signature`;
    expect(verifyJwtToken(tampered, 'access', now + 10)).toBeNull();
  });

  it('extracts Bearer token case-insensitively and validates refresh payload', () => {
    const headers = new Headers({ authorization: 'Bearer abc.def.ghi' });
    expect(extractBearerToken(headers)).toBe('abc.def.ghi');
    expect(extractBearerToken(new Headers())).toBeNull();

    expect(jwtRefreshSchema.parse({ refreshToken: 'tok123' }).refreshToken).toBe('tok123');
    expect(() => jwtRefreshSchema.parse({ refreshToken: '' })).toThrow();
  });
});

