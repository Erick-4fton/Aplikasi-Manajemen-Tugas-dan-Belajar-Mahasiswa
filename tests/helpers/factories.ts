import type { AuthenticatedUser, UserRole } from '@/modules/auth/types';

export function buildTestUser(
  overrides: Partial<AuthenticatedUser> & { role?: UserRole } = {}
): AuthenticatedUser {
  const role: UserRole = overrides.role ?? 'mahasiswa';
  return {
    id: overrides.id ?? BigInt(100),
    username: overrides.username ?? `test_${role}`,
    role,
    isActive: overrides.isActive ?? true,
    mustChangePassword: overrides.mustChangePassword ?? false,
    temporaryPasswordExpiresAt: overrides.temporaryPasswordExpiresAt ?? null,
    mahasiswaId: overrides.mahasiswaId ?? (role === 'mahasiswa' ? BigInt(10) : null),
    guruDosenId: overrides.guruDosenId ?? (role === 'guru_dosen' ? BigInt(20) : null),
    namaLengkap: overrides.namaLengkap ?? 'Pengguna Uji',
  };
}

