import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createJiti } = require('jiti');

const DOMAIN_TABLES = [
  'users',
  'mahasiswa',
  'guru_dosen',
  'mata_kuliah',
  'mahasiswa_mata_kuliah',
  'prioritas',
  'status_tugas',
  'status_belajar',
  'tugas',
  'aktivitas_belajar',
  'tugas_akademik_progress',
  'notifikasi',
];

const DROPPED_LARAVEL_INFRA_TABLES = [
  'sessions',
  'cache',
  'cache_locks',
  'jobs',
  'job_batches',
  'failed_jobs',
  'migrations',
];

const REQUIRED_AUTH_TABLES = [
  'auth_sessions',
  'auth_accounts',
  'auth_verifications',
];

function parseArgs(argv) {
  const args = { snapshot: '', compare: '' };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--snapshot' && argv[i + 1]) {
      args.snapshot = argv[i + 1];
      i += 1;
    } else if (argv[i] === '--compare' && argv[i + 1]) {
      args.compare = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

async function collectState(prisma) {
  const counts = {};
  for (const table of DOMAIN_TABLES) {
    const rows = await prisma.$queryRawUnsafe(`SELECT COUNT(*) AS cnt FROM \`${table}\``);
    counts[table] = Number(rows[0]?.cnt ?? 0);
  }

  const rawTables = await prisma.$queryRawUnsafe('SHOW TABLES');
  const tables = rawTables.map((row) => String(Object.values(row)[0]));

  return {
    capturedAt: new Date().toISOString(),
    counts,
    tables,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.snapshot && !args.compare) {
    console.error('Pemakaian: node scripts/verify-cutover-parity.mjs (--snapshot <file> | --compare <file>)');
    process.exit(1);
  }

  const jiti = createJiti(path.resolve('package.json'), {
    alias: { '@': path.resolve('src') },
  });
  const { prisma } = await jiti.import('./src/lib/prisma.ts');

  try {
    const state = await collectState(prisma);

    if (args.snapshot) {
      const targetPath = path.resolve(args.snapshot);
      await fs.mkdir(path.dirname(targetPath), { recursive: true });
      await fs.writeFile(targetPath, JSON.stringify(state, null, 2));
      console.info(JSON.stringify({ status: 'snapshot_saved', path: targetPath, counts: state.counts }, null, 2));
      return;
    }

    const baseline = JSON.parse(await fs.readFile(path.resolve(args.compare), 'utf8'));
    const mismatches = [];
    for (const table of DOMAIN_TABLES) {
      if (baseline.counts?.[table] !== state.counts[table]) {
        mismatches.push({
          table,
          before: baseline.counts?.[table] ?? null,
          after: state.counts[table],
        });
      }
    }

    const tableSet = new Set(state.tables);
    const remainingLaravelTables = DROPPED_LARAVEL_INFRA_TABLES.filter((t) => tableSet.has(t));
    const missingAuthTables = REQUIRED_AUTH_TABLES.filter((t) => !tableSet.has(t));

    const missingCredRows = await prisma.$queryRawUnsafe(
      "SELECT u.id_user, u.username FROM users u LEFT JOIN auth_accounts a ON a.user_id = u.id_user AND a.provider_id = 'credential' WHERE a.id IS NULL"
    );
    const academicTaskAnomalies = await prisma.$queryRawUnsafe(
      "SELECT COUNT(*) AS cnt FROM tugas WHERE task_type = 'academic' AND (id_mahasiswa_pemilik IS NOT NULL OR id_status IS NOT NULL)"
    );
    const notifAnomalies = await prisma.$queryRawUnsafe(
      "SELECT COUNT(*) AS cnt FROM notifikasi WHERE dedup_key NOT LIKE 'academic_task_assigned:%' AND dedup_key NOT LIKE 'academic_task_deadline:%' AND dedup_key NOT LIKE 'study_activity_reminder:%'"
    );

    const report = {
      status: 'ok',
      domainTableCount: DOMAIN_TABLES.length,
      mismatches,
      remainingLaravelTables,
      missingAuthTables,
      usersWithoutCredentialAccount: missingCredRows.length,
      academicTaskAnomalies: Number(academicTaskAnomalies[0]?.cnt ?? 0),
      notificationAnomalies: Number(notifAnomalies[0]?.cnt ?? 0),
      counts: state.counts,
    };

    if (
      mismatches.length > 0 ||
      remainingLaravelTables.length > 0 ||
      missingAuthTables.length > 0 ||
      missingCredRows.length > 0 ||
      report.academicTaskAnomalies > 0 ||
      report.notificationAnomalies > 0
    ) {
      report.status = 'failed';
      console.error(JSON.stringify(report, null, 2));
      process.exit(1);
    }

    console.info(JSON.stringify(report, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Parity verification failed.');
  process.exit(1);
});

