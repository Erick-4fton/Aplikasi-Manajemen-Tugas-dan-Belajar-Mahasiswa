import type { Prisma } from '@/generated/prisma/client';
import { NotFoundError, validateWithZod } from '@/lib/errors';
import { prisma } from '@/lib/prisma';
import { buildPaginationMeta } from '@/lib/schemas';
import {
  formatJakartaDate,
  formatJakartaDateTime,
  getJakartaDayUtcRange,
} from '@/lib/timezone';
import { assertPolicy } from '@/modules/auth/policy';
import type { AuthenticatedUser, UserRole } from '@/modules/auth/types';
import { notificationPolicy } from '@/modules/notifications/policy';
import { notificationQuerySchema } from '@/modules/notifications/schemas';

/**
 * Menghasilkan URL tujuan di App Router berdasarkan `resource_type`, `resource_id`, dan peran pengguna.
 */
export function resolveNotificationResourceUrl(
  notification: { resource_type: string | null; resource_id: bigint | null },
  role: UserRole
): string | null {
  if (notification.resource_id === null) {
    return null;
  }

  if (notification.resource_type === 'tugas') {
    if (role === 'mahasiswa') {
      return `/mahasiswa/academic-tasks/${notification.resource_id.toString()}`;
    }
    if (role === 'guru_dosen') {
      return `/guru-dosen/academic-tasks/${notification.resource_id.toString()}`;
    }
    return null;
  }

  if (notification.resource_type === 'aktivitas_belajar' && role === 'mahasiswa') {
    return `/mahasiswa/study-activities/${notification.resource_id.toString()}`;
  }

  return null;
}

/**
 * Mengambil daftar notifikasi milik pengguna yang sedang login (`T-NOTIF-01`).
 */
export async function listNotificationsForUser(
  actor: AuthenticatedUser,
  rawQuery: unknown
) {
  assertPolicy(notificationPolicy.viewAny(actor));
  const query = validateWithZod(notificationQuerySchema, rawQuery ?? {});

  const where: Prisma.NotifikasiWhereInput = {
    id_user: actor.id,
    ...(query.unread === 'unread' ? { is_read: false } : {}),
  };

  const skip = (query.page - 1) * query.limit;
  const [items, total, unreadCount] = await Promise.all([
    prisma.notifikasi.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ tanggal_dibuat: 'desc' }, { id_notifikasi: 'desc' }],
    }),
    prisma.notifikasi.count({ where }),
    prisma.notifikasi.count({
      where: {
        id_user: actor.id,
        is_read: false,
      },
    }),
  ]);

  return {
    items: items.map((item) => ({
      ...item,
      resourceUrl: resolveNotificationResourceUrl(item, actor.role),
    })),
    unreadCount,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
}

/**
 * Menandai satu notifikasi milik sendiri sebagai telah dibaca secara idempotent (`T-NOTIF-02`).
 */
export async function markNotificationRead(
  actor: AuthenticatedUser,
  notificationId: bigint
) {
  const existing = await prisma.notifikasi.findUnique({
    where: { id_notifikasi: notificationId },
  });

  if (!existing) {
    throw new NotFoundError('Notifikasi tidak ditemukan.');
  }

  assertPolicy(notificationPolicy.markRead(actor, existing.id_user));

  const updated = existing.is_read
    ? existing
    : await prisma.notifikasi.update({
        where: { id_notifikasi: notificationId },
        data: {
          is_read: true,
          read_at: new Date(),
          updated_at: new Date(),
        },
      });

  return {
    ...updated,
    resourceUrl: resolveNotificationResourceUrl(updated, actor.role),
  };
}

/**
 * Menandai seluruh notifikasi milik pengguna login sebagai telah dibaca.
 */
export async function markAllNotificationsRead(actor: AuthenticatedUser) {
  assertPolicy(notificationPolicy.markAllRead(actor));

  const now = new Date();
  const result = await prisma.notifikasi.updateMany({
    where: {
      id_user: actor.id,
      is_read: false,
    },
    data: {
      is_read: true,
      read_at: now,
      updated_at: now,
    },
  });

  return { updatedCount: result.count };
}

/**
 * Mengirim pengingat deadline H-1 WIB hanya untuk tugas akademik aktif & progres belum Selesai (`T-NOTIF-06`, `T-NOTIF-07`, `T-NOTIF-09`).
 */
export async function dispatchAcademicTaskDeadlines(
  now: Date = new Date()
): Promise<number> {
  const { startUtc, endUtc } = getJakartaDayUtcRange(1, now);

  const progressRows = await prisma.progresTugasAkademik.findMany({
    where: {
      tugas: {
        task_type: 'academic',
        is_closed: false,
        is_archived: false,
        deadline: {
          gte: startUtc,
          lt: endUtc,
        },
      },
      statusTugas: {
        nama_status: { not: 'Selesai' },
      },
    },
    orderBy: { id_progress: 'asc' },
    include: {
      tugas: {
        select: {
          id_tugas: true,
          judul_tugas: true,
          deadline: true,
          mataKuliah: { select: { kode_mata_kuliah: true } },
        },
      },
      mahasiswa: {
        select: {
          id_mahasiswa: true,
          id_user: true,
          is_archived: true,
          user: { select: { is_active: true } },
        },
      },
    },
  });

  const activeRows = progressRows.filter(
    (row) => !row.mahasiswa.is_archived && row.mahasiswa.user.is_active
  );

  if (activeRows.length === 0) {
    return 0;
  }

  const created = await prisma.notifikasi.createMany({
    data: activeRows.map((row) => {
      const courseCode = row.tugas.mataKuliah?.kode_mata_kuliah ?? 'mata kuliah';
      const deadlineLabel = formatJakartaDateTime(row.tugas.deadline);
      const deadlineDateWib = formatJakartaDate(row.tugas.deadline);

      return {
        id_user: row.mahasiswa.id_user,
        tipe: 'academic_task_deadline',
        judul: 'Pengingat deadline tugas',
        pesan: `Deadline tugas "${row.tugas.judul_tugas}" untuk ${courseCode} adalah ${deadlineLabel}. Progres Anda masih belum Selesai.`,
        resource_type: 'tugas',
        resource_id: row.tugas.id_tugas,
        is_read: false,
        read_at: null,
        dedup_key: `academic_task_deadline:${row.tugas.id_tugas}:${row.mahasiswa.id_mahasiswa}:${deadlineDateWib}`,
        tanggal_dibuat: now,
        created_at: now,
        updated_at: now,
      };
    }),
    skipDuplicates: true,
  });

  return created.count;
}

/**
 * Mengirim pengingat aktivitas belajar yang dimulai dalam 60 menit ke depan dan berstatus `Direncanakan` (`T-NOTIF-08`, `T-NOTIF-09`).
 */
export async function dispatchStudyActivityReminders(
  now: Date = new Date()
): Promise<number> {
  const windowEnd = new Date(now.getTime() + 60 * 60 * 1000);

  const activities = await prisma.aktivitasBelajar.findMany({
    where: {
      is_archived: false,
      waktu_mulai: {
        gte: now,
        lte: windowEnd,
      },
      statusBelajar: {
        nama_status: 'Direncanakan',
      },
    },
    orderBy: { id_aktivitas: 'asc' },
    include: {
      mataKuliah: { select: { kode_mata_kuliah: true } },
      mahasiswa: {
        select: {
          id_mahasiswa: true,
          id_user: true,
          is_archived: true,
          user: { select: { is_active: true } },
        },
      },
    },
  });

  const activeActivities = activities.filter(
    (activity) => !activity.mahasiswa.is_archived && activity.mahasiswa.user.is_active
  );

  if (activeActivities.length === 0) {
    return 0;
  }

  const created = await prisma.notifikasi.createMany({
    data: activeActivities.map((activity) => {
      const courseSuffix = activity.mataKuliah
        ? ` untuk ${activity.mataKuliah.kode_mata_kuliah}`
        : '';
      const startLabel = formatJakartaDateTime(activity.waktu_mulai);
      const startKey = activity.waktu_mulai
        .toISOString()
        .slice(0, 19)
        .replace('T', ' ');

      return {
        id_user: activity.mahasiswa.id_user,
        tipe: 'study_activity_reminder',
        judul: 'Pengingat aktivitas belajar',
        pesan: `Aktivitas "${activity.judul_aktivitas}"${courseSuffix} dimulai pukul ${startLabel}.`,
        resource_type: 'aktivitas_belajar',
        resource_id: activity.id_aktivitas,
        is_read: false,
        read_at: null,
        dedup_key: `study_activity_reminder:${activity.id_aktivitas}:${activity.mahasiswa.id_mahasiswa}:${startKey}`,
        tanggal_dibuat: now,
        created_at: now,
        updated_at: now,
      };
    }),
    skipDuplicates: true,
  });

  return created.count;
}

/**
 * Menjalankan seluruh dispatcher pengingat terjadwal secara idempotent.
 */
export async function dispatchScheduledNotifications(now: Date = new Date()) {
  const [deadlineCount, studyCount] = await Promise.all([
    dispatchAcademicTaskDeadlines(now),
    dispatchStudyActivityReminders(now),
  ]);

  return {
    deadlineCount,
    studyCount,
    total: deadlineCount + studyCount,
  };
}

/**
 * Menghapus notifikasi yang lebih lama dari masa retensi default 90 hari (`T-NOTIF-05`).
 */
export async function cleanupOldNotifications(
  retentionDays = 90,
  now: Date = new Date()
): Promise<number> {
  const cutoff = new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
  const deleted = await prisma.notifikasi.deleteMany({
    where: {
      tanggal_dibuat: { lt: cutoff },
    },
  });
  return deleted.count;
}

