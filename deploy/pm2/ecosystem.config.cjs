module.exports = {
  apps: [
    {
      name: 'nextjs-web',
      cwd: '/opt/manajemen-tugas/project',
      script: 'npm',
      args: 'run start',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 10,
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        HOSTNAME: '127.0.0.1',
        TZ: 'Asia/Jakarta',
      },
    },
    {
      name: 'bullmq-worker',
      cwd: '/opt/manajemen-tugas/project',
      script: 'npm',
      args: 'run worker:start',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 10,
      env: {
        NODE_ENV: 'production',
        TZ: 'Asia/Jakarta',
      },
    },
  ],
};

