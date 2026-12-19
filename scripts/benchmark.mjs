/**
 * @fileoverview Playwright performance benchmark runner for ParisarLekhan (24 tools).
 * Serves the static Next.js export (`out/`), runs each tool against matching files in
 * `benchmarks/corpus/`, samples CDP JSHeapUsedSize for peak memory, and reads `window.__perf`
 * for stage-level breakdowns.
 *
 * Usage:
 *   node scripts/benchmark.mjs [--iterations=3] [--filter=merge-pdf,split-pdf]
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

async function loadPlaywright() {
  for (const pkg of ['playwright', 'playwright-core']) {
    try {
      return await import(pkg);
    } catch {
      // try next
    }
  }
  throw new Error(
    'Neither "playwright" nor "playwright-core" is installed. Install playwright-core or playwright to run benchmarks.'
  );
}

const OUT_DIR = path.resolve(process.cwd(), 'out');
const CORPUS_DIR = path.resolve(process.cwd(), 'benchmarks', 'corpus');
const RESULTS_JSON = path.resolve(process.cwd(), 'benchmarks', 'results.json');
const RESULTS_MD = path.resolve(process.cwd(), 'benchmarks', 'results.md');

const args = process.argv.slice(2);
const iterArg = args.find((a) => a.startsWith('--iterations='));
const ITERATIONS = iterArg ? Math.max(1, parseInt(iterArg.split('=')[1], 10)) : 3;
const filterArg = args.find((a) => a.startsWith('--filter='));
const FILTER_SET = filterArg ? new Set(filterArg.split('=')[1].split(',').map((s) => s.trim())) : null;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function resolveSafeStaticFile(rootDir, reqUrl) {
  const baseDir = path.resolve(rootDir);
  const relPath = reqUrl === '/' ? 'index.html' : reqUrl.replace(/^\/+/, '');
  let candidate = path.resolve(baseDir, relPath);
  if (candidate !== baseDir && !candidate.startsWith(baseDir + path.sep)) {
    return null;
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    candidate = path.resolve(candidate, 'index.html');
  } else if (!fs.existsSync(candidate) && fs.existsSync(`${candidate}.html`)) {
    candidate = `${candidate}.html`;
  }
  if (!candidate.startsWith(baseDir + path.sep) || !fs.existsSync(candidate)) {
    return null;
  }
  return candidate;
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      const filePath = resolveSafeStaticFile(rootDir, reqUrl);
      if (!filePath) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, idx))];
}

function findChromiumExecutable() {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) {
    return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  }
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const msPw = path.join(localAppData, 'ms-playwright');
    if (fs.existsSync(msPw)) {
      const dirs = fs.readdirSync(msPw).filter((d) => d.startsWith('chromium-'));
      for (const d of dirs.sort().reverse()) {
        const candidate = path.join(msPw, d, 'chrome-win64', 'chrome.exe');
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return undefined;
}

const PDF_CORPUS = [
  '1mb-text.pdf',
  '20mb-scanned.pdf',
  '100p-text.pdf',
  '50mb-image-heavy.pdf',
  'password-protected.pdf',
  'corrupt.pdf',
];

const TOOL_SPECS = [
  { slug: 'merge-pdf', kind: 'merge', files: PDF_CORPUS },
  { slug: 'split-pdf', kind: 'split', files: PDF_CORPUS },
  { slug: 'organize-pdf', kind: 'organize', files: PDF_CORPUS },
  { slug: 'rotate-pdf', kind: 'rotate', files: PDF_CORPUS },
  { slug: 'compress-pdf', kind: 'compress', files: PDF_CORPUS },
  { slug: 'resize-pdf', kind: 'resize', files: PDF_CORPUS },
  { slug: 'crop-pdf', kind: 'crop', files: PDF_CORPUS },
  { slug: 'edit-pdf', kind: 'edit', files: PDF_CORPUS },
  { slug: 'add-page-numbers', kind: 'page-numbers', files: PDF_CORPUS },
  { slug: 'add-watermark', kind: 'watermark', files: PDF_CORPUS },
  { slug: 'protect-pdf', kind: 'in-dev', files: [] },
  { slug: 'extract-pages', kind: 'split', files: PDF_CORPUS },
  { slug: 'remove-pages', kind: 'organize', files: PDF_CORPUS },
  { slug: 'jpg-to-pdf', kind: 'images-to-pdf', files: ['sample.png'] },
  { slug: 'word-to-pdf', kind: 'in-dev', files: [] },
  { slug: 'powerpoint-to-pdf', kind: 'in-dev', files: [] },
  { slug: 'excel-to-pdf', kind: 'in-dev', files: [] },
  { slug: 'html-to-pdf', kind: 'html-to-pdf', files: ['sample.html'] },
  { slug: 'scan-to-pdf', kind: 'scan-to-pdf', files: ['sample.png'] },
  { slug: 'pdf-to-jpg', kind: 'pdf-to-images', files: PDF_CORPUS },
  { slug: 'pdf-to-png', kind: 'pdf-to-images', files: PDF_CORPUS },
  { slug: 'pdf-to-word', kind: 'pdf-to-office', files: PDF_CORPUS },
  { slug: 'pdf-to-powerpoint', kind: 'pdf-to-office', files: PDF_CORPUS },
  { slug: 'pdf-to-excel', kind: 'pdf-to-office', files: PDF_CORPUS },
];

async function sampleHeapMb(cdp) {
  try {
    const { metrics } = await cdp.send('Performance.getMetrics');
    const used = metrics.find((m) => m.name === 'JSHeapUsedSize');
    return used ? used.value / (1024 * 1024) : 0;
  } catch {
    return 0;
  }
}

async function runSingleIteration(page, cdp, baseUrl, spec, corpusFile) {
  const url = `${baseUrl}/tools/${spec.slug}`;
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.__perf?.clear?.());

  let peakHeapMb = await sampleHeapMb(cdp);
  let polling = true;
  const poller = (async () => {
    while (polling) {
      const h = await sampleHeapMb(cdp);
      if (h > peakHeapMb) peakHeapMb = h;
      await new Promise((r) => setTimeout(r, 150));
    }
  })();

  const startMs = performance.now();
  let outcome = 'ok';

  try {
    if (spec.kind === 'html-to-pdf') {
      const htmlPath = path.join(CORPUS_DIR, corpusFile);
      await page.locator('input[type="file"]').setInputFiles(htmlPath);
      const btn = page.getByRole('button', { name: /Download Direct PDF/i });
      await btn.waitFor({ state: 'visible', timeout: 15000 });
      await btn.click();
      const alertOrResult = page.locator('[aria-label="Operation Result"], [role="alert"]').filter({ hasText: /\S/ }).first();
      await alertOrResult.waitFor({ timeout: 60000 });
    } else if (spec.kind === 'scan-to-pdf') {
      const imgPath = path.join(CORPUS_DIR, corpusFile);
      await page.locator('input[type="file"]').setInputFiles(imgPath);
      const btn = page.getByRole('button', { name: /Create PDF/i });
      await btn.waitFor({ state: 'visible', timeout: 15000 });
      await btn.click();
      const alertOrResult = page.locator('[aria-label="Operation Result"], [role="alert"]').filter({ hasText: /\S/ }).first();
      await alertOrResult.waitFor({ timeout: 60000 });
    } else if (spec.kind === 'images-to-pdf') {
      const imgPath = path.join(CORPUS_DIR, corpusFile);
      await page.locator('input[type="file"]').setInputFiles(imgPath);
      const btn = page.getByRole('button', { name: /Generate PDF/i });
      await btn.waitFor({ state: 'visible', timeout: 15000 });
      await btn.click();
      const alertOrResult = page.locator('[aria-label="Operation Result"], [role="alert"]').filter({ hasText: /\S/ }).first();
      await alertOrResult.waitFor({ timeout: 60000 });
    } else if (spec.kind === 'merge') {
      const filePath = path.join(CORPUS_DIR, corpusFile);
      const secondPath =
        corpusFile === '1mb-text.pdf'
          ? path.join(CORPUS_DIR, '100p-text.pdf')
          : path.join(CORPUS_DIR, '1mb-text.pdf');
      await page.locator('input[type="file"]').setInputFiles([filePath, secondPath], { timeout: 60000 });
      const btn = page.getByRole('button', { name: /Merge 2 Files/i });
      await btn.waitFor({ state: 'visible', timeout: 15000 });
      await btn.click();
      const alertOrResult = page.locator('[aria-label="Operation Result"], [role="alert"]').filter({ hasText: /\S/ }).first();
      await alertOrResult.waitFor({ timeout: 120000 });
    } else if (spec.kind === 'pdf-to-office') {
      const filePath = path.join(CORPUS_DIR, corpusFile);
      await page.locator('input[type="file"]').setInputFiles(filePath);
      // Wait for parsePdfDocumentModel to finish (action button or error/scanned notice)
      const actionBtn = page.getByRole('button', { name: /Convert to (Word|PowerPoint|Excel)/i });
      const alertOrScanned = page.locator(':text("Cannot Complete Conversion"), :text("Scanned PDF Limitation")');
      await Promise.race([
        actionBtn.waitFor({ state: 'visible', timeout: 120000 }),
        alertOrScanned.first().waitFor({ state: 'visible', timeout: 120000 }),
      ]);
      if (await actionBtn.isVisible()) {
        const downloadPromise = page.waitForEvent('download', { timeout: 120000 }).catch(() => null);
        await actionBtn.click();
        await Promise.race([
          downloadPromise,
          page.locator('[role="alert"]').filter({ hasText: /\S/ }).first().waitFor({ state: 'visible', timeout: 120000 }),
        ]);
      } else {
        outcome = 'rejected/unsupported';
      }
    } else {
      // Standard single-PDF workspace (split, organize, rotate, compress, resize, crop, edit, page-numbers, watermark, pdf-to-images)
      const filePath = path.join(CORPUS_DIR, corpusFile);
      await page.locator('input[type="file"]').first().setInputFiles(filePath);

      // Wait for either preview error, dropzone rejection, or action button to appear
      const previewError = page.locator(
        '[aria-label="PDF Page Thumbnails"], [aria-label="Organize Pages"], :text("Unable to Preview PDF"), [role="alert"]'
      ).filter({ hasText: /\S/ });
      if (spec.kind !== 'compress') {
        await previewError.first().waitFor({ state: 'visible', timeout: 60000 }).catch(() => {});
      }

      const unableToPreview = await page.locator(':text("Unable to Preview PDF")').isVisible().catch(() => false);
      const earlyAlert = await page.locator('[role="alert"]').filter({ hasText: /\S/ }).first().isVisible().catch(() => false);
      if (unableToPreview || earlyAlert) {
        outcome = 'rejected/unsupported';
      } else {
        if (spec.kind === 'split') {
          const rangeInput = page.locator('#split-range-input');
          await rangeInput.fill('1');
        }
        const actionBtn = page.locator('button').filter({
          hasText: /^(Extract|Rotate|Compress|Resize|Crop|Apply|Save Document|Add Page Numbers|Convert to)/i,
        }).last();
        await actionBtn.waitFor({ state: 'visible', timeout: 60000 });
        if (await actionBtn.isDisabled()) {
          outcome = 'disabled';
        } else {
          await actionBtn.click();
          await page
            .locator('[aria-label="Operation Result"], [aria-label="Compression Result"], [aria-label="Extracted Images"], [role="alert"]')
            .filter({ hasText: /\S/ })
            .first()
            .waitFor({ state: 'visible', timeout: 120000 });
        }
      }
    }

    const alertLoc = page.locator('[role="alert"]').filter({ hasText: /\S/ }).first();
    const alertVisible = await alertLoc.isVisible().catch(() => false);
    if (alertVisible && outcome === 'ok') {
      const alertText = (await alertLoc.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
      outcome = `error-alert: ${alertText.slice(0, 70)}`;
    }
  } catch (err) {
    outcome = `timeout/err: ${err.message.slice(0, 60)}`;
  } finally {
    polling = false;
    await poller;
    const endHeap = await sampleHeapMb(cdp);
    if (endHeap > peakHeapMb) peakHeapMb = endHeap;
  }

  const durationMs = Math.round((performance.now() - startMs) * 100) / 100;
  const perfSummary = await page.evaluate(() => window.__perf?.summary?.() || []);

  return { durationMs, peakHeapMb: Math.round(peakHeapMb * 100) / 100, outcome, perfSummary };
}

async function main() {
  if (!fs.existsSync(OUT_DIR)) {
    throw new Error('Static export `out/` not found. Run `npm run build` first.');
  }
  if (!fs.existsSync(CORPUS_DIR)) {
    throw new Error('Test corpus `benchmarks/corpus/` not found. Run `node scripts/generate-corpus.mjs` first.');
  }

  const pw = await loadPlaywright();
  const executablePath = findChromiumExecutable();
  const { server, url: baseUrl } = await startStaticServer(OUT_DIR);
  console.log(`Static server listening at ${baseUrl}`);

  const browser = await pw.chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
    args: ['--js-flags=--expose-gc'],
  });

  const allResults = [];

  try {
    const specs = FILTER_SET ? TOOL_SPECS.filter((s) => FILTER_SET.has(s.slug)) : TOOL_SPECS;

    for (const spec of specs) {
      if (spec.kind === 'in-dev') {
        allResults.push({
          tool: spec.slug,
          file: '-',
          outcome: 'in-development',
          p50Ms: null,
          p95Ms: null,
          peakHeapMb: null,
          stages: {},
        });
        continue;
      }

      for (const corpusFile of spec.files) {
        const durations = [];
        const heaps = [];
        let lastOutcome = 'ok';
        let lastSummary = [];

        // Use 1 iteration for heavy 50MB/100p pdf-to-images to keep total runtime reasonable, else ITERATIONS
        const runs =
          (corpusFile === '50mb-image-heavy.pdf' || (corpusFile === '100p-text.pdf' && spec.kind === 'pdf-to-images'))
            ? Math.min(ITERATIONS, 2)
            : ITERATIONS;

        for (let iter = 0; iter < runs; iter++) {
          const context = await browser.newContext({ acceptDownloads: true });
          const page = await context.newPage();
          const cdp = await context.newCDPSession(page);
          await cdp.send('Performance.enable');

          const res = await runSingleIteration(page, cdp, baseUrl, spec, corpusFile);
          durations.push(res.durationMs);
          heaps.push(res.peakHeapMb);
          lastOutcome = res.outcome;
          lastSummary = res.perfSummary;

          await context.close();
        }

        const sorted = [...durations].sort((a, b) => a - b);
        const p50Ms = Math.round(percentile(sorted, 50) * 100) / 100;
        const p95Ms = Math.round(percentile(sorted, 95) * 100) / 100;
        const peakHeapMb = Math.round(Math.max(...heaps) * 100) / 100;

        const stages = {};
        for (const s of lastSummary) {
          stages[`${s.op}:${s.stage}`] = s.totalMs;
        }

        const row = { tool: spec.slug, file: corpusFile, outcome: lastOutcome, p50Ms, p95Ms, peakHeapMb, stages };
        allResults.push(row);
        console.log(
          `[bench] ${spec.slug} | ${corpusFile} | ${lastOutcome} | p50=${p50Ms}ms | p95=${p95Ms}ms | heap=${peakHeapMb}MB`
        );
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  fs.mkdirSync(path.dirname(RESULTS_JSON), { recursive: true });
  fs.writeFileSync(RESULTS_JSON, JSON.stringify(allResults, null, 2));

  const lines = [
    '| Tool | Corpus File | Outcome | p50 (ms) | p95 (ms) | Peak JS Heap (MB) |',
    '| --- | --- | --- | ---: | ---: | ---: |',
  ];
  for (const r of allResults) {
    lines.push(
      `| \`${r.tool}\` | \`${r.file}\` | ${r.outcome} | ${r.p50Ms ?? '-'} | ${r.p95Ms ?? '-'} | ${r.peakHeapMb ?? '-'} |`
    );
  }
  fs.writeFileSync(RESULTS_MD, lines.join('\n') + '\n');
  console.log(`\nSaved benchmark results to ${RESULTS_MD} and ${RESULTS_JSON}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
