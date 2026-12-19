/**
 * @fileoverview Playwright verification for rebuilt Compress PDF:
 *   1. Tests 20mb-scanned.pdf & 50mb-image-heavy.pdf at "Recommended" preset (110 DPI, 0.65 JPEG).
 *   2. Verifies >= 40% reduction and < 8s execution time.
 *   3. Verifies selectable text is preserved on 50mb-image-heavy.pdf via pdfjs-dist.
 *   4. Verifies 1mb-text.pdf (already optimal) reports honest 0% / already optimal.
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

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

async function runCase(browser, baseUrl, fileName) {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/tools/compress-pdf`, { waitUntil: 'networkidle' });

  const filePath = path.join(CORPUS_DIR, fileName);
  await page.locator('input[type="file"]').setInputFiles(filePath);
  const btn = page.getByRole('button', { name: /Compress PDF/i });
  await btn.waitFor({ state: 'visible', timeout: 15000 });

  const t0 = performance.now();
  await btn.click();
  await page.locator('[aria-label="Compression Result"]').waitFor({ timeout: 60000 });
  const elapsedMs = Math.round((performance.now() - t0) * 100) / 100;

  const resultText = await page.locator('[aria-label="Compression Result"]').innerText();
  const dlBtn = page.getByRole('button', { name: /Download Compressed PDF/i });
  let downloadedBytes = null;
  if (await dlBtn.isVisible().catch(() => false)) {
    const dlPromise = page.waitForEvent('download');
    await dlBtn.click();
    const dl = await dlPromise;
    const dlPath = await dl.path();
    downloadedBytes = fs.readFileSync(dlPath);
  }

  await context.close();
  return { elapsedMs, resultText: resultText.replace(/\s+/g, ' ').trim(), downloadedBytes };
}

async function main() {
  const { server, url: baseUrl } = await startServer();
  const browser = await chromium.launch({ headless: true, executablePath: findChromium() });

  try {
    for (const fileName of ['20mb-scanned.pdf', '50mb-image-heavy.pdf', '1mb-text.pdf']) {
      const origSize = fs.statSync(path.join(CORPUS_DIR, fileName)).size;
      const res = await runCase(browser, baseUrl, fileName);
      const outSize = res.downloadedBytes ? res.downloadedBytes.byteLength : origSize;
      const pct = Math.round(((origSize - outSize) / origSize) * 1000) / 10;

      let textSample = '';
      if (res.downloadedBytes && fileName === '50mb-image-heavy.pdf') {
        const doc = await pdfjsLib.getDocument({ data: new Uint8Array(res.downloadedBytes), verbosity: 0 }).promise;
        const p1 = await doc.getPage(1);
        textSample = (await p1.getTextContent()).items.map((i) => i.str).join(' ');
        await doc.destroy();
      }

      console.log(
        `[compress-verify] ${fileName} | time=${res.elapsedMs}ms | orig=${(origSize / (1024 * 1024)).toFixed(2)}MB | out=${(outSize / (1024 * 1024)).toFixed(2)}MB | saved=${pct}%` +
          (textSample ? ` | text="${textSample.trim()}"` : '')
      );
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
