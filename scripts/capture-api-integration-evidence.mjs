import 'dotenv/config';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const BASE_URL = 'http://127.0.0.1:3000';
const EVIDENCE_DIR = path.resolve('bukti/api-integration');

async function waitForHealth(timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Server Next.js tidak merespons /api/health.');
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

async function main() {
  await fs.mkdir(EVIDENCE_DIR, { recursive: true });

  const serverProc = spawn('npm', ['run', 'start'], {
    stdio: 'ignore',
    detached: false,
    env: { ...process.env, PORT: '3000', HOSTNAME: '127.0.0.1' },
  });

  try {
    await waitForHealth();

    const browser = await chromium.launch({ headless: true });
    try {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
      });
      const page = await context.newPage();

      // Login sebagai Mahasiswa mhs1
      await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
      await page.getByLabel('Username').fill('mhs1');
      await page.getByLabel('Password').fill('password');
      await page.getByRole('button', { name: /Masuk/i }).click();
      await page.waitForURL('**/mahasiswa/dashboard');

      // Buka Planner & Sistem Pakar (Light Mode)
      await page.goto(`${BASE_URL}/mahasiswa/study-planner`, { waitUntil: 'networkidle' });
      await page.getByText('Rekomendasi Prioritas Sistem Pakar').waitFor({ state: 'visible' });
      await page.waitForTimeout(500);
      await page.screenshot({
        path: path.join(EVIDENCE_DIR, '01-study-planner-light.png'),
        fullPage: true,
      });

      // Toggle ke Dark Mode
      const themeButton = page.getByRole('button', { name: /Ubah tema/i });
      if ((await themeButton.count()) > 0) {
        await themeButton.first().click();
        await page.waitForTimeout(400);
      }
      await page.screenshot({
        path: path.join(EVIDENCE_DIR, '02-study-planner-dark.png'),
        fullPage: true,
      });

      // Kumpulkan bukti respons JSON live dari browser context
      const liveResponses = await page.evaluate(async () => {
        const s1 = await fetch('/api/integrations/holidays?year=2026');
        const s1Json = await s1.json();

        const s2 = await fetch('/api/mahasiswa/study-recommendations?year=2026&days=30');
        const s2Json = await s2.json();

        const s3 = await fetch('/api/integrations/holidays?year=1800');
        const s3Json = await s3.json();

        return {
          scenario1_holidays: { status: s1.status, body: s1Json },
          scenario2_recommendations: { status: s2.status, body: s2Json },
          scenario3_validation_error: { status: s3.status, body: s3Json },
        };
      });

      // Unauthenticated request (401) dari context bersih
      const unauthRes = await fetch(`${BASE_URL}/api/integrations/holidays?year=2026`);
      const unauthJson = await unauthRes.json();

      const allEvidence = {
        capturedAt: new Date().toISOString(),
        ...liveResponses,
        scenario3_unauthenticated: { status: unauthRes.status, body: unauthJson },
      };

      await fs.writeFile(
        path.join(EVIDENCE_DIR, 'live-api-responses.json'),
        JSON.stringify(allEvidence, null, 2)
      );

      // Render screenshot ringkasan bukti 4 skenario API
      const s1Preview = JSON.stringify(
        {
          status: allEvidence.scenario1_holidays.status,
          data: {
            ...allEvidence.scenario1_holidays.body.data,
            holidays: allEvidence.scenario1_holidays.body.data.holidays.slice(0, 3),
          },
        },
        null,
        2
      );
      const s2Preview = JSON.stringify(
        {
          status: allEvidence.scenario2_recommendations.status,
          data: {
            holidaySyncStatus: allEvidence.scenario2_recommendations.body.data.holidaySyncStatus,
            holidaySource: allEvidence.scenario2_recommendations.body.data.holidaySource,
            summary: allEvidence.scenario2_recommendations.body.data.summary,
            firstRecommendation:
              allEvidence.scenario2_recommendations.body.data.recommendations[0] ?? null,
          },
        },
        null,
        2
      );
      const s3Preview = JSON.stringify(allEvidence.scenario3_validation_error, null, 2);
      const s4Preview = JSON.stringify(allEvidence.scenario3_unauthenticated, null, 2);

      await page.setContent(`
        <!doctype html>
        <html lang="id">
        <head>
          <meta charset="utf-8" />
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #e2e8f0; margin: 24px; }
            h1 { font-size: 20px; margin: 0 0 16px; color: #38bdf8; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
            .card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 14px; }
            .title { font-size: 13px; font-weight: 700; margin-bottom: 8px; color: #f8fafc; }
            .ok { color: #4ade80; }
            .err { color: #f87171; }
            pre { margin: 0; font-size: 11px; line-height: 1.4; white-space: pre-wrap; word-break: break-word; color: #cbd5e1; }
          </style>
        </head>
        <body>
          <h1>Bukti Eksekusi Live API Integration &amp; Error Handling</h1>
          <div class="grid">
            <div class="card">
              <div class="title ok">Skenario 1 (200 OK) — GET /api/integrations/holidays?year=2026</div>
              <pre>${escapeHtml(s1Preview)}</pre>
            </div>
            <div class="card">
              <div class="title ok">Skenario 2 (200 OK) — GET /api/mahasiswa/study-recommendations</div>
              <pre>${escapeHtml(s2Preview)}</pre>
            </div>
            <div class="card">
              <div class="title err">Skenario 3a (422 Validation) — GET /api/integrations/holidays?year=1800</div>
              <pre>${escapeHtml(s3Preview)}</pre>
            </div>
            <div class="card">
              <div class="title err">Skenario 3b (401 Unauthenticated) — Tanpa Cookie Sesi</div>
              <pre>${escapeHtml(s4Preview)}</pre>
            </div>
          </div>
        </body>
        </html>
      `);
      await page.screenshot({
        path: path.join(EVIDENCE_DIR, '03-api-scenarios-evidence.png'),
        fullPage: true,
      });

      await context.close();
    } finally {
      await browser.close();
    }
  } finally {
    serverProc.kill('SIGTERM');
  }

  console.info('Live API integration screenshots & JSON responses saved.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

