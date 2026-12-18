import { type Job, Worker } from 'bullmq';
import { createWorkerRedisConnection } from '@/jobs/connection';
import {
  NOTIFICATIONS_QUEUE_NAME,
  type NotificationJobName,
  type NotificationJobPayload,
} from '@/jobs/queues';
import { logger } from '@/lib/logger';
import {
  cleanupOldNotifications,
  dispatchScheduledNotifications,
} from '@/modules/notifications/service';

/**
 * Memproses satu job BullMQ pada queue `notifications`.
 */
export async function processNotificationJob(
  job: Job<NotificationJobPayload, unknown, NotificationJobName>
) {
  const referenceNow = job.data?.triggeredAt
    ? new Date(job.data.triggeredAt)
    : new Date();

  switch (job.name) {
    case 'notifications-dispatch':
      return dispatchScheduledNotifications(referenceNow);
    case 'notifications-cleanup': {
      const deletedCount = await cleanupOldNotifications(90, referenceNow);
      return { deletedCount };
    }
    case 'academic-task-assigned':
      return {
        acknowledged: true,
        taskId: job.data?.taskId ?? null,
      };
  }
}

/**
 * Membuat instance BullMQ Worker untuk memproses pengingat notifikasi dan cleanup retensi.
 */
export function createNotificationsWorker(queueName = NOTIFICATIONS_QUEUE_NAME) {
  const worker = new Worker<NotificationJobPayload, unknown, NotificationJobName>(
    queueName,
    processNotificationJob,
    {
      connection: createWorkerRedisConnection(),
      concurrency: 2,
    }
  );

  worker.on('failed', (job, error) => {
    logger.error('BullMQ notification job failed', {
      jobId: job?.id,
      jobName: job?.name,
      error,
    });
  });

  return worker;
}

