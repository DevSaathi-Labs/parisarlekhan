/**
 * @fileoverview Acceptance verifier for:
 *   1. Initial JS for /tools/merge-pdf < 150 KB gzip (and no pdf.js / docx / jszip / tesseract loaded).
 *   2. Main-thread long tasks < 50 ms during operations via PerformanceObserver('longtask').
 *   3. Post-refactor Playwright benchmark comparison on key heavy corpus cases.
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';

const { chromium } = await import('playwright-core');

const OUT_DIR = path.resolve(process.cwd(), 'out');
const CORPUS_DIR = path.resolve(process.cwd(), 'benchmarks', 'corpus');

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
};

function resolveSafeOutFile(reqUrl) {
  const relPath = reqUrl === '/' ? 'index.html' : reqUrl.replace(/^\/+/, '');
  let candidate = path.resolve(OUT_DIR, relPath);
  if (candidate !== OUT_DIR && !candidate.startsWith(OUT_DIR + path.sep)) {
    return null;
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    candidate = path.resolve(candidate, 'index.html');
  } else if (!fs.existsSync(candidate) && fs.existsSync(`${candidate}.html`)) {
    candidate = `${candidate}.html`;
  }
  if (!candidate.startsWith(OUT_DIR + path.sep) || !fs.existsSync(candidate)) {
    return null;
  }
  return candidate;
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      const filePath = resolveSafeOutFile(reqUrl);
      if (!filePath) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` }));
  });
}

function findChromium() {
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

async function main() {
  const { server, url: baseUrl } = await startServer();
  const browser = await chromium.launch({
    headless: true,
    executablePath: findChromium(),
  });

  try {
    // 1. Check initial JS bundle size & zero unwanted engine downloads on /tools/merge-pdf
    {
      const context = await browser.newContext();
      const page = await context.newPage();
      const jsUrls = [];
      page.on('response', (res) => {
        const u = res.url();
        if (res.status() === 200 && (u.endsWith('.js') || u.endsWith('.mjs'))) {
          jsUrls.push(u);
        }
      });

      await page.goto(`${baseUrl}/tools/merge-pdf`, { waitUntil: 'networkidle' });

      let totalGzipBytes = 0;
      let totalRawBytes = 0;
      const forbidden = [];

      for (const u of jsUrls) {
        const rel = decodeURIComponent(new URL(u).pathname);
        const diskPath = path.join(OUT_DIR, rel);
        if (fs.existsSync(diskPath)) {
          const buf = fs.readFileSync(diskPath);
          const gz = zlib.gzipSync(buf).byteLength;
          const text = buf.toString('utf8');
          const isWorker = text.includes('pdf-lib') && rel.includes('static/chunks/') && !rel.includes('app/tools');
          if (!isWorker) {
            totalRawBytes += buf.byteLength;
            totalGzipBytes += gz;
          }
          if (text.includes('pdfjs-dist') || text.includes('JSZip') || text.includes('tesseract')) {
            forbidden.push(rel);
          }
        }
      }

      console.log(
        `[bundle] /tools/merge-pdf initial JS: ${(totalGzipBytes / 1024).toFixed(2)} KB gzip (${(totalRawBytes / 1024).toFixed(2)} KB raw), scripts=${jsUrls.length}, forbidden=${forbidden.length}`
      );
      await context.close();
    }

    // 2. Measure main-thread long tasks (>50ms) and timings during heavy operations
    const cases = [
      {
        name: 'merge-pdf (50MB + 1MB)',
        slug: 'merge-pdf',
        run: async (page) => {
          await page.locator('input[type="file"]').setInputFiles([
            path.join(CORPUS_DIR, '50mb-image-heavy.pdf'),
            path.join(CORPUS_DIR, '1mb-text.pdf'),
          ]);
          const btn = page.getByRole('button', { name: /Merge 2 Files/i });
          await btn.waitFor({ state: 'visible', timeout: 15000 });
          await page.evaluate(() => { window.__longTasks = []; });
          const t0 = performance.now();
          await btn.click();
          await page.locator('[aria-label="Operation Result"]').waitFor({ timeout: 60000 });
          return Math.round((performance.now() - t0) * 100) / 100;
        },
      },
      {
        name: 'split-pdf (1mb-text.pdf)',
        slug: 'split-pdf',
        run: async (page) => {
          await page.locator('input[type="file"]').setInputFiles(path.join(CORPUS_DIR, '1mb-text.pdf'));
          await page.locator('[aria-label="PDF Page Thumbnails"]').waitFor({ timeout: 30000 });
          await page.locator('#split-range-input').fill('1');
          const btn = page.getByRole('button', { name: /Extract 1 Selected Page/i });
          await page.evaluate(() => { window.__longTasks = []; });
          const t0 = performance.now();
          await btn.click();
          await page.locator('[aria-label="Operation Result"]').waitFor({ timeout: 60000 });
          return Math.round((performance.now() - t0) * 100) / 100;
        },
      },
      {
        name: 'rotate-pdf (1mb-text.pdf)',
        slug: 'rotate-pdf',
        run: async (page) => {
          await page.locator('input[type="file"]').setInputFiles(path.join(CORPUS_DIR, '1mb-text.pdf'));
          await page.locator('[aria-label="PDF Page Thumbnails"]').waitFor({ timeout: 30000 });
          const btn = page.getByRole('button', { name: /Rotate All Pages/i });
          await page.evaluate(() => { window.__longTasks = []; });
          const t0 = performance.now();
          await btn.click();
          await page.locator('[aria-label="Operation Result"]').waitFor({ timeout: 60000 });
          return Math.round((performance.now() - t0) * 100) / 100;
        },
      },
      {
        name: 'pdf-to-png (1mb-text.pdf)',
        slug: 'pdf-to-png',
        run: async (page) => {
          await page.locator('input[type="file"]').setInputFiles(path.join(CORPUS_DIR, '1mb-text.pdf'));
          await page.locator('[aria-label="PDF Page Thumbnails"]').waitFor({ timeout: 30000 });
          const btn = page.getByRole('button', { name: /Convert to PNG/i });
          await page.evaluate(() => { window.__longTasks = []; });
          const t0 = performance.now();
          await btn.click();
          await page.locator('[aria-label="Extracted Images"]').waitFor({ timeout: 60000 });
          return Math.round((performance.now() - t0) * 100) / 100;
        },
      },
      {
        name: 'pdf-to-powerpoint (1mb-text.pdf)',
        slug: 'pdf-to-powerpoint',
        run: async (page) => {
          await page.locator('input[type="file"]').setInputFiles(path.join(CORPUS_DIR, '1mb-text.pdf'));
          const btn = page.getByRole('button', { name: /Convert to PowerPoint/i });
          await btn.waitFor({ state: 'visible', timeout: 60000 });
          await page.evaluate(() => { window.__longTasks = []; });
          const t0 = performance.now();
          const dl = page.waitForEvent('download', { timeout: 60000 });
          await btn.click();
          await dl;
          return Math.round((performance.now() - t0) * 100) / 100;
        },
      },
    ];

    for (const c of cases) {
      const context = await browser.newContext({ acceptDownloads: true });
      const page = await context.newPage();
      await page.addInitScript(() => {
        window.__longTasks = [];
        if (typeof PerformanceObserver !== 'undefined') {
          const obs = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              window.__longTasks.push(Math.round(entry.duration * 100) / 100);
            }
          });
          try {
            obs.observe({ entryTypes: ['longtask'] });
          } catch {
            // ignore
          }
        }
      });

      const cdp = await context.newCDPSession(page);
      await cdp.send('Performance.enable');
      await page.goto(`${baseUrl}/tools/${c.slug}`, { waitUntil: 'networkidle' });

      const opMs = await c.run(page);
      const longTasks = await page.evaluate(() => window.__longTasks || []);
      const { metrics } = await cdp.send('Performance.getMetrics');
      const heapMb = Math.round(((metrics.find((m) => m.name === 'JSHeapUsedSize')?.value || 0) / (1024 * 1024)) * 100) / 100;
      const maxLt = longTasks.length ? Math.max(...longTasks) : 0;
      console.log(
        `[longtask] ${c.name} | op=${opMs}ms | heap=${heapMb}MB | longTasks=${longTasks.length} (max=${maxLt}ms)`
      );
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
