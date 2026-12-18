export const ROLE_VALUES = ['mahasiswa', 'guru_dosen', 'admin'] as const;

export type UserRole = (typeof ROLE_VALUES)[number];

export const ROLE_HOME_PATHS: Record<UserRole, string> = {
  mahasiswa: '/mahasiswa/dashboard',
  guru_dosen: '/guru-dosen/dashboard',
  admin: '/admin/dashboard',
};

export interface AuthenticatedUser {
  id: bigint;
  username: string;
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
  temporaryPasswordExpiresAt: Date | null;
  mahasiswaId: bigint | null;
  guruDosenId: bigint | null;
  namaLengkap: string;
}

export interface SessionContext {
  sessionId: bigint;
  token: string;
  expiresAt: Date;
  user: AuthenticatedUser;
}

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (ROLE_VALUES as readonly string[]).includes(value);
}

