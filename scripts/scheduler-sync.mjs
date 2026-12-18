import 'dotenv/config';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createJiti } = require('jiti');

async function main() {
  const jiti = createJiti(path.resolve('package.json'), {
    alias: { '@': path.resolve('src') },
  });

  const { registerNotificationJobSchedulers } = await jiti.import('./src/jobs/scheduler.ts');
  const { closeNotificationsQueue } = await jiti.import('./src/jobs/queues.ts');
  const { disconnectRedis } = await jiti.import('./src/lib/redis.ts');

  try {
    const result = await registerNotificationJobSchedulers();
    console.info(JSON.stringify({ status: 'ok', ...result }));
  } finally {
    await closeNotificationsQueue();
    await disconnectRedis();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Scheduler sync failed.');
  process.exit(1);
});

