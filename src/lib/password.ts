import bcrypt from 'bcryptjs';

export const BCRYPT_COST = 12;

/**
 * Menghasilkan hash password menggunakan bcryptjs (cost factor 12, prefix `$2b$12$`).
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

/**
 * Memverifikasi password plaintext terhadap hash bcrypt (`$2y$12$` legacy Laravel
 * maupun `$2b$12$` baru) secara langsung tanpa mengubah format hash tersimpan.
 */
export async function verifyPassword(data: {
  hash: string;
  password: string;
}): Promise<boolean> {
  if (!data.hash || !data.password) {
    return false;
  }
  return bcrypt.compare(data.password, data.hash);
}

/**
 * Memeriksa apakah temporary password sudah melewati batas waktu berlaku.
 */
export function isTemporaryPasswordExpired(
  expiresAt: Date | string | null | undefined,
  now: Date = new Date()
): boolean {
  if (!expiresAt) {
    return false;
  }
  const parsed = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  if (Number.isNaN(parsed.getTime())) {
    return true;
  }
  return parsed.getTime() < now.getTime();
}

