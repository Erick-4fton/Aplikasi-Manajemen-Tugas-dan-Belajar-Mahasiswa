#!/usr/bin/env node
/**
 * Performance & Load Testing CLI (SDLC Stage 6 — SRS-NFR-PERF-001/002)
 * Zero external dependency (Node.js 22+ built-in fetch & performance.now).
 *
 * Usage:
 *   npm run test:load
 *   node scripts/load-test.mjs --url http://127.0.0.1:3000 --endpoints /api/health,/,/login --requests 100 --concurrency 10
 */

import { performance } from 'node:perf_hooks';

function parseArgs(argv) {
  const args = {
    url: process.env.LOAD_TEST_URL || 'http://127.0.0.1:3000',
    endpoints: ['/api/health', '/', '/login'],
    requests: 60,
    concurrency: 10,
    p95BudgetMs: 500,
    timeoutMs: 5000,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--help' || token === '-h') {
      args.help = true;
    } else if (token === '--url' && argv[i + 1]) {
      args.url = argv[++i].replace(/\/+$/, '');
    } else if (token === '--endpoints' && argv[i + 1]) {
      args.endpoints = argv[++i]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (token === '--requests' && argv[i + 1]) {
      args.requests = Math.max(1, Number.parseInt(argv[++i], 10) || 60);
    } else if (token === '--concurrency' && argv[i + 1]) {
      args.concurrency = Math.max(1, Number.parseInt(argv[++i], 10) || 10);
    } else if (token === '--p95-budget-ms' && argv[i + 1]) {
      args.p95BudgetMs = Math.max(1, Number.parseInt(argv[++i], 10) || 500);
    }
  }

  return args;
}

function percentile(sortedValues, p) {
  if (sortedValues.length === 0) return 0;
  const idx = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil((p / 100) * sortedValues.length) - 1)
  );
  return sortedValues[idx];
}

async function runEndpointLoadTest(baseUrl, endpoint, totalRequests, concurrency, timeoutMs) {
  const targetUrl = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const latencies = [];
  const statusCounts = {};
  let failed = 0;
  let dispatched = 0;

  const startedAt = performance.now();

  async function worker() {
    while (true) {
      const current = dispatched;
      if (current >= totalRequests) break;
      dispatched += 1;

      const reqStart = performance.now();
      try {
        const res = await fetch(targetUrl, {
          method: 'GET',
          signal: AbortSignal.timeout(timeoutMs),
        });
        await res.arrayBuffer();
        const elapsed = performance.now() - reqStart;
        latencies.push(elapsed);
        const key = String(res.status);
        statusCounts[key] = (statusCounts[key] || 0) + 1;
        if (res.status >= 400) {
          failed += 1;
        }
      } catch {
        const elapsed = performance.now() - reqStart;
        latencies.push(elapsed);
        statusCounts.NETWORK_ERROR = (statusCounts.NETWORK_ERROR || 0) + 1;
        failed += 1;
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, totalRequests) }, () => worker());
  await Promise.all(workers);

  const totalMs = performance.now() - startedAt;
  const sorted = [...latencies].sort((a, b) => a - b);
  const avg = sorted.reduce((sum, v) => sum + v, 0) / (sorted.length || 1);

  return {
    endpoint,
    targetUrl,
    totalRequests,
    concurrency: Math.min(concurrency, totalRequests),
    durationMs: Number(totalMs.toFixed(1)),
    rps: Number(((totalRequests / totalMs) * 1000).toFixed(1)),
    failed,
    errorRatePct: Number(((failed / totalRequests) * 100).toFixed(2)),
    statusCounts,
    latencyMs: {
      min: Number((sorted[0] || 0).toFixed(1)),
      avg: Number(avg.toFixed(1)),
      p50: Number(percentile(sorted, 50).toFixed(1)),
      p95: Number(percentile(sorted, 95).toFixed(1)),
      p99: Number(percentile(sorted, 99).toFixed(1)),
      max: Number((sorted[sorted.length - 1] || 0).toFixed(1)),
    },
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.help) {
    console.log(`Load Test Runner (SDLC Stage 6 — SRS-NFR-PERF-002)
Usage:
  node scripts/load-test.mjs [--url http://127.0.0.1:3000] [--endpoints /api/health,/,/login] [--requests 60] [--concurrency 10] [--p95-budget-ms 500]`);
    process.exit(0);
  }

  const results = [];
  let hasSlaViolation = false;

  for (const endpoint of opts.endpoints) {
    const res = await runEndpointLoadTest(
      opts.url,
      endpoint,
      opts.requests,
      opts.concurrency,
      opts.timeoutMs
    );
    const slaPass = res.failed === 0 && res.latencyMs.p95 <= opts.p95BudgetMs;
    if (!slaPass) hasSlaViolation = true;
    results.push({ ...res, slaPass });
  }

  console.log(
    JSON.stringify(
      {
        timestamp: new Date().toISOString(),
        baseUrl: opts.url,
        slaBudgetP95Ms: opts.p95BudgetMs,
        overallPass: !hasSlaViolation,
        results,
      },
      null,
      2
    )
  );

  if (hasSlaViolation) {
    process.exitCode = 1;
  }
}

void main();
