import 'dotenv/config';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createJiti } = require('jiti');

async function main() {
  const jiti = createJiti(path.resolve('package.json'), {
    alias: { '@': path.resolve('src') },
  });

  const { seedReferenceData } = await jiti.import('./prisma/seed.ts');
  const { prisma } = await jiti.import('./src/lib/prisma.ts');

  try {
    const result = await seedReferenceData();
    console.info(JSON.stringify({ status: 'ok', seeded: result }));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Database seed failed.');
  process.exit(1);
});

