import 'dotenv/config';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createJiti } = require('jiti');

const isSmokeMode = process.argv.includes('--smoke');

async function main() {
  const jiti = createJiti(path.resolve('package.json'), {
    alias: { '@': path.resolve('src') },
  });

  const { createNotificationsWorker } = await jiti.import('./src/jobs/worker.ts');
  const { registerNotificationJobSchedulers } = await jiti.import('./src/jobs/scheduler.ts');
  const { closeNotificationsQueue } = await jiti.import('./src/jobs/queues.ts');
  const { disconnectRedis } = await jiti.import('./src/lib/redis.ts');
  const { prisma } = await jiti.import('./src/lib/prisma.ts');
  const { logger } = await jiti.import('./src/lib/logger.ts');

  const schedulerResult = await registerNotificationJobSchedulers();
  const worker = createNotificationsWorker();
  await worker.waitUntilReady();

  logger.info('BullMQ worker ready', {
    schedulers: schedulerResult.schedulers,
    smoke: isSmokeMode,
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info('Shutting down BullMQ worker', { signal });
    await worker.close();
    await closeNotificationsQueue();
    await disconnectRedis();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  if (isSmokeMode) {
    console.info(
      JSON.stringify({
        status: 'ok',
        workerReady: true,
        schedulers: schedulerResult.schedulers,
      })
    );
    await shutdown('SMOKE_DONE');
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'BullMQ worker failed to start.');
  process.exit(1);
});

