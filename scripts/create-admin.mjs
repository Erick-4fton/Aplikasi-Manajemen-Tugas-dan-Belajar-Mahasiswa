import 'dotenv/config';
import path from 'node:path';
import readline from 'node:readline';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createJiti } = require('jiti');

function parseArgs(argv) {
  const args = { username: '', password: '' };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--username' && argv[i + 1]) {
      args.username = argv[i + 1];
      i += 1;
    } else if (token.startsWith('--username=')) {
      args.username = token.slice('--username='.length);
    } else if (token === '--password' && argv[i + 1]) {
      args.password = argv[i + 1];
      i += 1;
    } else if (token.startsWith('--password=')) {
      args.password = token.slice('--password='.length);
    }
  }
  return args;
}

function promptInput(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main() {
  const parsed = parseArgs(process.argv.slice(2));
  const username = parsed.username || (await promptInput('Username admin: '));
  const password = parsed.password || (await promptInput('Password admin (min 8 karakter): '));

  const jiti = createJiti(path.resolve('package.json'), {
    alias: { '@': path.resolve('src') },
  });

  const { createAdminAccount } = await jiti.import('./src/modules/auth/service.ts');
  const { prisma } = await jiti.import('./src/lib/prisma.ts');

  try {
    const created = await createAdminAccount({ username, password });
    console.info(`Akun admin '${created.username}' berhasil dibuat (id=${created.id}).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Gagal membuat akun admin.');
  process.exit(1);
});

