import { Queue } from 'bullmq';
import { createQueueRedisConnection } from '@/jobs/connection';

export const NOTIFICATIONS_QUEUE_NAME = 'notifications';

export type NotificationJobName =
  | 'academic-task-assigned'
  | 'notifications-dispatch'
  | 'notifications-cleanup';

export interface NotificationJobPayload {
  taskId?: string;
  userIds?: string[];
  triggeredAt?: string;
}

const globalForQueues = globalThis as unknown as {
  notificationsQueue?: Queue<NotificationJobPayload, unknown, NotificationJobName>;
};

export function getNotificationsQueue(): Queue<
  NotificationJobPayload,
  unknown,
  NotificationJobName
> {
  if (!globalForQueues.notificationsQueue) {
    globalForQueues.notificationsQueue = new Queue(NOTIFICATIONS_QUEUE_NAME, {
      connection: createQueueRedisConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: { count: 200 },
        removeOnFail: { count: 500 },
      },
    });
  }
  return globalForQueues.notificationsQueue;
}

export async function closeNotificationsQueue(): Promise<void> {
  if (globalForQueues.notificationsQueue) {
    await globalForQueues.notificationsQueue.close();
    globalForQueues.notificationsQueue = undefined;
  }
}

