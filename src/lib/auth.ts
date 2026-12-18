import { APIError, betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { username } from 'better-auth/plugins';
import { createBetterAuthPrismaClient } from '@/lib/auth-prisma-bridge';
import { getServerEnv } from '@/lib/env';
import { hashPassword, isTemporaryPasswordExpired, verifyPassword } from '@/lib/password';
import { prisma } from '@/lib/prisma';
import { parseBigIntId } from '@/lib/serializer';

function createAuthInstance() {
  const env = getServerEnv();
  const bridgedPrisma = createBetterAuthPrismaClient(prisma);

  return betterAuth({
    appName: env.APP_NAME,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    database: prismaAdapter(bridgedPrisma, {
      provider: 'mysql',
    }),
    advanced: {
      database: {
        generateId: 'serial',
      },
      useSecureCookies: env.NODE_ENV === 'production',
    },
    session: {
      expiresIn: env.SESSION_LIFETIME_SECONDS,
      updateAge: Math.min(3600, Math.max(60, Math.floor(env.SESSION_LIFETIME_SECONDS / 2))),
    },
    plugins: [
      username({
        minUsernameLength: 3,
        maxUsernameLength: 50,
      }),
    ],
    emailAndPassword: {
      enabled: true,
      password: {
        hash: hashPassword,
        verify: verifyPassword,
      },
    },
    user: {
      fields: {
        createdAt: 'created_at',
        updatedAt: 'updated_at',
      },
      additionalFields: {
        role: {
          type: 'string',
          required: true,
        },
        is_active: {
          type: 'boolean',
          required: true,
        },
        must_change_password: {
          type: 'boolean',
          required: true,
        },
        temporary_password_expires_at: {
          type: 'date',
          required: false,
        },
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const userId = parseBigIntId(session.userId);
            if (!userId) {
              throw APIError.fromStatus('UNAUTHORIZED', {
                message: 'Identitas pengguna tidak valid.',
              });
            }

            const dbUser = await prisma.user.findUnique({
              where: { id: userId },
              select: {
                id: true,
                is_active: true,
                must_change_password: true,
                temporary_password_expires_at: true,
                mahasiswa: { select: { is_archived: true } },
                guruDosen: { select: { is_archived: true } },
              },
            });

            if (
              !dbUser ||
              !dbUser.is_active ||
              dbUser.mahasiswa?.is_archived ||
              dbUser.guruDosen?.is_archived
            ) {
              throw APIError.fromStatus('FORBIDDEN', {
                message: 'Akun Anda tidak aktif atau telah diarsipkan.',
              });
            }

            if (
              dbUser.must_change_password &&
              isTemporaryPasswordExpired(dbUser.temporary_password_expires_at)
            ) {
              throw APIError.fromStatus('FORBIDDEN', {
                message: 'Password sementara sudah kedaluwarsa. Hubungi Admin untuk menerbitkan ulang.',
              });
            }
          },
        },
      },
    },
  });
}

export type BetterAuthInstance = ReturnType<typeof createAuthInstance>;

const globalForAuth = globalThis as unknown as {
  betterAuthInstance?: BetterAuthInstance;
};

/**
 * Mengembalikan singleton Better Auth yang terinisialisasi lazy saat runtime server
 * agar kompilasi statis `next build` tidak bergantung pada env runtime.
 */
export function getAuth(): BetterAuthInstance {
  if (!globalForAuth.betterAuthInstance) {
    globalForAuth.betterAuthInstance = createAuthInstance();
  }
  return globalForAuth.betterAuthInstance;
}

export const auth: BetterAuthInstance = new Proxy({} as BetterAuthInstance, {
  has(_target, prop) {
    if (prop === 'handler' || prop === 'api' || prop === '$context') {
      return true;
    }
    return prop in getAuth();
  },
  get(_target, prop, receiver) {
    const instance = getAuth();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});
