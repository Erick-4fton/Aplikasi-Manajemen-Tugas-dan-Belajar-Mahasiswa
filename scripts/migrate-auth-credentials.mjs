import 'dotenv/config';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createJiti } = require('jiti');

async function main() {
  const jiti = createJiti(path.resolve('package.json'), {
    alias: { '@': path.resolve('src') },
  });

  const { prisma } = await jiti.import('./src/lib/prisma.ts');

  try {
    const result = await prisma.$transaction(async (tx) => {
      const users = await tx.user.findMany({
        include: {
          mahasiswa: { select: { nama_lengkap: true } },
          guruDosen: { select: { nama_lengkap: true } },
        },
        orderBy: { id: 'asc' },
      });

      let updatedUsers = 0;
      let syncedAccounts = 0;

      for (const user of users) {
        const displayName =
          user.mahasiswa?.nama_lengkap ??
          user.guruDosen?.nama_lengkap ??
          user.username;
        const syntheticEmail = `${user.username}@users.internal`;

        if (
          user.name !== displayName ||
          user.email !== syntheticEmail ||
          user.displayUsername !== user.username
        ) {
          await tx.user.update({
            where: { id: user.id },
            data: {
              name: displayName,
              email: syntheticEmail,
              displayUsername: user.username,
            },
          });
          updatedUsers += 1;
        }

        await tx.authAccount.upsert({
          where: {
            providerId_accountId: {
              providerId: 'credential',
              accountId: String(user.id),
            },
          },
          update: {
            password: user.password,
          },
          create: {
            userId: user.id,
            accountId: String(user.id),
            providerId: 'credential',
            password: user.password,
          },
        });
        syncedAccounts += 1;
      }

      return {
        totalUsers: users.length,
        updatedUsers,
        syncedAccounts,
      };
    });

    console.info(JSON.stringify({ status: 'ok', ...result }));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Credential migration failed.');
  process.exit(1);
});

