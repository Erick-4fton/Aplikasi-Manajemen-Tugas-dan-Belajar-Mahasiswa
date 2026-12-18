import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '@/generated/prisma/client';
import { getServerEnv } from '@/lib/env';

const globalForPrisma = globalThis as unknown as {
  prismaInstance?: PrismaClient;
};

const LOCAL_DEV_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

/**
 * Menambahkan `allowPublicKeyRetrieval=true` otomatis pada URL koneksi lokal
 * non-TLS di mode development/test agar cold-start `caching_sha2_password`
 * pada MySQL 8.4 tidak gagal dengan ER_CANNOT_RETRIEVE_RSA_KEY.
 */
export function buildAdapterDatabaseUrl(rawUrl: string, nodeEnv: string): string {
  if (nodeEnv === 'production') {
    return rawUrl;
  }

  try {
    const parsed = new URL(rawUrl);
    if (
      LOCAL_DEV_HOSTS.has(parsed.hostname) &&
      !parsed.searchParams.has('ssl') &&
      !parsed.searchParams.has('allowPublicKeyRetrieval')
    ) {
      parsed.searchParams.set('allowPublicKeyRetrieval', 'true');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function createPrismaClient(): PrismaClient {
  const { DATABASE_URL, NODE_ENV } = getServerEnv();
  const adapter = new PrismaMariaDb(buildAdapterDatabaseUrl(DATABASE_URL, NODE_ENV));

  return new PrismaClient({
    adapter,
    log: NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
}

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prismaInstance) {
    globalForPrisma.prismaInstance = createPrismaClient();
  }
  return globalForPrisma.prismaInstance;
}

/**
 * Server-side only Prisma Client singleton.
 * Diinisialisasi secara lazy saat diakses agar aman pada tahap `next build`
 * tanpa memerlukan koneksi database aktif saat kompilasi statis.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getPrisma();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

