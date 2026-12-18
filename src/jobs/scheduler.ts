import { getNotificationsQueue } from '@/jobs/queues';

export const DISPATCH_SCHEDULER_ID = 'notifications-dispatch' as const;
export const CLEANUP_SCHEDULER_ID = 'notifications-cleanup' as const;

/**
 * Mendaftarkan jadwal berulang BullMQ (`upsertJobScheduler`) pada Redis `8`:
 * - Pengingat deadline H-1 & aktivitas belajar setiap 15 menit.
 * - Cleanup retensi notifikasi >90 hari setiap pukul 02:00 WIB.
 */
export async function registerNotificationJobSchedulers(
  queue = getNotificationsQueue()
) {
  await Promise.all([
    queue.upsertJobScheduler(
      DISPATCH_SCHEDULER_ID,
      {
        pattern: '*/15 * * * *',
        tz: 'Asia/Jakarta',
      },
      {
        name: 'notifications-dispatch',
        data: {},
      }
    ),
    queue.upsertJobScheduler(
      CLEANUP_SCHEDULER_ID,
      {
        pattern: '0 2 * * *',
        tz: 'Asia/Jakarta',
      },
      {
        name: 'notifications-cleanup',
        data: {},
      }
    ),
  ]);

  return {
    schedulers: [DISPATCH_SCHEDULER_ID, CLEANUP_SCHEDULER_ID],
  };
}

