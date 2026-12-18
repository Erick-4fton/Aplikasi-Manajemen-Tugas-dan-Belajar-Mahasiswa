import 'dotenv/config';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createJiti } = require('jiti');

const applyMode = process.argv.includes('--apply');

async function main() {
  const jiti = createJiti(path.resolve('package.json'), {
    alias: { '@': path.resolve('src') },
  });

  const { prisma } = await jiti.import('./src/lib/prisma.ts');
  const { formatJakartaDate } = await jiti.import('./src/lib/timezone.ts');

  try {
    const academicTasks = await prisma.tugas.findMany({
      where: { task_type: 'academic' },
      include: {
        guruDosenPembuat: { select: { id_guru_dosen: true, id_user: true } },
        mataKuliah: {
          select: {
            guruDosen: { select: { id_guru_dosen: true, id_user: true } },
          },
        },
      },
    });

    const taskFixes = [];
    for (const task of academicTasks) {
      const lecturer = task.guruDosenPembuat ?? task.mataKuliah?.guruDosen ?? null;
      const expectedUserId = lecturer?.id_user ?? task.id_user;
      const expectedLecturerId = lecturer?.id_guru_dosen ?? task.id_pembuat_guru_dosen;

      const needsFix =
        task.id_mahasiswa_pemilik !== null ||
        task.id_status !== null ||
        task.id_user !== expectedUserId ||
        task.id_pembuat_guru_dosen !== expectedLecturerId;

      if (needsFix) {
        taskFixes.push({
          id_tugas: task.id_tugas,
          judul_tugas: task.judul_tugas,
          expectedUserId,
          expectedLecturerId,
        });
      }
    }

    const legacyNotifications = await prisma.notifikasi.findMany({
      where: {
        AND: [
          { dedup_key: { not: { startsWith: 'academic_task_assigned:' } } },
          { dedup_key: { not: { startsWith: 'academic_task_deadline:' } } },
          { dedup_key: { not: { startsWith: 'study_activity_reminder:' } } },
        ],
      },
      include: {
        user: {
          select: {
            mahasiswa: { select: { id_mahasiswa: true } },
          },
        },
      },
    });

    const notifFixes = [];
    for (const notif of legacyNotifications) {
      const studentId = notif.user?.mahasiswa?.id_mahasiswa;
      if (!studentId) {
        continue;
      }

      const assignedMatch = /^tugas_baru:(\d+)$/.exec(notif.dedup_key);
      const deadlineMatch = /^deadline:(\d+)$/.exec(notif.dedup_key);

      if (assignedMatch) {
        const taskId = BigInt(assignedMatch[1]);
        notifFixes.push({
          id_notifikasi: notif.id_notifikasi,
          id_user: notif.id_user,
          oldKey: notif.dedup_key,
          newKey: `academic_task_assigned:${taskId}:${studentId}`,
          tipe: 'academic_task_assigned',
          resource_type: 'tugas',
          resource_id: taskId,
        });
      } else if (deadlineMatch) {
        const taskId = BigInt(deadlineMatch[1]);
        const targetTask = await prisma.tugas.findUnique({
          where: { id_tugas: taskId },
          select: { deadline: true },
        });
        const dateKey = targetTask
          ? formatJakartaDate(targetTask.deadline)
          : formatJakartaDate(notif.tanggal_dibuat);
        notifFixes.push({
          id_notifikasi: notif.id_notifikasi,
          id_user: notif.id_user,
          oldKey: notif.dedup_key,
          newKey: `academic_task_deadline:${taskId}:${studentId}:${dateKey}`,
          tipe: 'academic_task_deadline',
          resource_type: 'tugas',
          resource_id: taskId,
        });
      }
    }

    if (applyMode && (taskFixes.length > 0 || notifFixes.length > 0)) {
      await prisma.$transaction(async (tx) => {
        for (const fix of taskFixes) {
          await tx.tugas.update({
            where: { id_tugas: fix.id_tugas },
            data: {
              id_user: fix.expectedUserId,
              id_pembuat_guru_dosen: fix.expectedLecturerId,
              id_mahasiswa_pemilik: null,
              id_status: null,
              updated_at: new Date(),
            },
          });
        }

        for (const fix of notifFixes) {
          const duplicate = await tx.notifikasi.findUnique({
            where: {
              id_user_dedup_key: {
                id_user: fix.id_user,
                dedup_key: fix.newKey,
              },
            },
            select: { id_notifikasi: true },
          });

          if (!duplicate) {
            await tx.notifikasi.update({
              where: { id_notifikasi: fix.id_notifikasi },
              data: {
                dedup_key: fix.newKey,
                tipe: fix.tipe,
                resource_type: fix.resource_type,
                resource_id: fix.resource_id,
                updated_at: new Date(),
              },
            });
          }
        }
      });
    }

    console.info(
      JSON.stringify(
        {
          mode: applyMode ? 'apply' : 'dry-run',
          academicTaskAnomalies: taskFixes.map((f) => ({
            id_tugas: f.id_tugas.toString(),
            judul_tugas: f.judul_tugas,
          })),
          notificationAnomalies: notifFixes.map((f) => ({
            id_notifikasi: f.id_notifikasi.toString(),
            oldKey: f.oldKey,
            newKey: f.newKey,
          })),
        },
        null,
        2
      )
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Hygiene script failed.');
  process.exit(1);
});
