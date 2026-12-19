import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright-core';
import { unzipSync } from 'fflate';

const OUT_DIR = path.resolve('out');
const CORPUS_DIR = path.resolve('benchmarks/corpus');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.ico': 'image/x-icon',
};

function resolveSafeOutFile(cleanUrl) {
  const relPath = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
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

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      const filePath = resolveSafeOutFile(cleanUrl);
      if (!filePath) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

function findChromeExecutable() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const candidate = path.join(
    localAppData,
    'ms-playwright',
    'chromium-1248',
    'chrome-win64',
    'chrome.exe'
  );
  if (fs.existsSync(candidate)) return candidate;
  return undefined;
}

async function readDownloadBytes(download) {
  const filePath = await download.path();
  return new Uint8Array(fs.readFileSync(filePath));
}

async function run() {
  const { server, baseUrl } = await startStaticServer();
  const executablePath = findChromeExecutable();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  const results = [];
  let failed = false;

  try {
    const context = await browser.newContext({ acceptDownloads: true });
    const page = await context.newPage();

    // 1. PDF to Word (1mb-text.pdf, >20 pages)
    {
      await page.goto(`${baseUrl}/tools/pdf-to-word`, { waitUntil: 'networkidle' });
      const t0 = performance.now();
      await page.setInputFiles('input[type="file"]', path.join(CORPUS_DIR, '1mb-text.pdf'));
      const convertBtn = page.getByRole('button', { name: /Convert to Word/i });
      await convertBtn.waitFor({ state: 'visible', timeout: 30000 });
      const tParsed = performance.now();

      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 30000 }),
        convertBtn.click(),
      ]);
      const tDone = performance.now();

      const bytes = await readDownloadBytes(download);
      const entries = unzipSync(bytes);
      const hasDoc = Boolean(entries['word/document.xml']);
      const hasStyles = Boolean(entries['word/styles.xml']);
      const hasNumbering = Boolean(entries['word/numbering.xml']);
      const totalMs = Math.round(tDone - t0);
      const parseMs = Math.round(tParsed - t0);
      const buildMs = Math.round(tDone - tParsed);
      const ok = hasDoc && hasStyles && hasNumbering && totalMs < 6000;
      if (!ok) failed = true;
      results.push({
        test: 'pdf-to-word (1mb-text.pdf)',
        parseMs,
        buildMs,
        totalMs,
        sizeKB: Math.round(bytes.length / 1024),
        ok,
        detail: `doc=${hasDoc} styles=${hasStyles} num=${hasNumbering}`,
      });
    }

    // 2. PDF to PowerPoint (Fast & Best layout)
    for (const mode of ['fast', 'best']) {
      await page.goto(`${baseUrl}/tools/pdf-to-powerpoint`, { waitUntil: 'networkidle' });
      const t0 = performance.now();
      await page.setInputFiles('input[type="file"]', path.join(CORPUS_DIR, '1mb-text.pdf'));
      const convertBtn = page.getByRole('button', { name: /Convert to PowerPoint/i });
      await convertBtn.waitFor({ state: 'visible', timeout: 30000 });
      const tParsed = performance.now();

      if (mode === 'best') {
        await page.locator('input[name="conversionMode"][value="best"]').check();
      }

      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 60000 }),
        convertBtn.click(),
      ]);
      const tDone = performance.now();
      const bytes = await readDownloadBytes(download);
      const entries = unzipSync(bytes);
      const hasSlide1 = Boolean(entries['ppt/slides/slide1.xml']);
      const hasMedia1 = Boolean(entries['ppt/media/slide1.jpg']);
      const ok = hasSlide1 && (mode === 'fast' ? !hasMedia1 : hasMedia1);
      if (!ok) failed = true;
      results.push({
        test: `pdf-to-powerpoint (${mode})`,
        parseMs: Math.round(tParsed - t0),
        buildMs: Math.round(tDone - tParsed),
        totalMs: Math.round(tDone - t0),
        sizeKB: Math.round(bytes.length / 1024),
        ok,
        detail: `slide1=${hasSlide1} media1=${hasMedia1}`,
      });
    }

    // 3. PDF to Excel (100p-text.pdf with tables)
    {
      await page.goto(`${baseUrl}/tools/pdf-to-excel`, { waitUntil: 'networkidle' });
      const t0 = performance.now();
      await page.setInputFiles('input[type="file"]', path.join(CORPUS_DIR, '100p-text.pdf'));
      const convertBtn = page.getByRole('button', { name: /Convert to Excel/i });
      await convertBtn.waitFor({ state: 'visible', timeout: 30000 });
      const tParsed = performance.now();

      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 30000 }),
        convertBtn.click(),
      ]);
      const tDone = performance.now();
      const bytes = await readDownloadBytes(download);
      const entries = unzipSync(bytes);
      const hasSharedStrings = Boolean(entries['xl/sharedStrings.xml']);
      const hasSheet1 = Boolean(entries['xl/worksheets/sheet1.xml']);
      const ok = hasSharedStrings && hasSheet1;
      if (!ok) failed = true;
      results.push({
        test: 'pdf-to-excel (100p-text.pdf)',
        parseMs: Math.round(tParsed - t0),
        buildMs: Math.round(tDone - tParsed),
        totalMs: Math.round(tDone - t0),
        sizeKB: Math.round(bytes.length / 1024),
        ok,
        detail: `sharedStrings=${hasSharedStrings} sheet1=${hasSheet1}`,
      });
    }

    // 4. Scanned PDF detection + OCR UI offer (20mb-scanned.pdf)
    {
      await page.goto(`${baseUrl}/tools/pdf-to-word`, { waitUntil: 'networkidle' });
      const t0 = performance.now();
      await page.setInputFiles('input[type="file"]', path.join(CORPUS_DIR, '20mb-scanned.pdf'));
      const ocrBtn = page.getByRole('button', { name: /Run OCR/i });
      await ocrBtn.waitFor({ state: 'visible', timeout: 30000 });
      const tDetected = performance.now();
      const langSelectVisible = await page.getByLabel('OCR Language').isVisible();
      const ok = langSelectVisible;
      if (!ok) failed = true;
      results.push({
        test: 'scanned-pdf detection + OCR UI (20mb-scanned.pdf)',
        parseMs: Math.round(tDetected - t0),
        buildMs: 0,
        totalMs: Math.round(tDetected - t0),
        sizeKB: 0,
        ok,
        detail: `ocrButton=true langSelect=${langSelectVisible}`,
      });
    }

    console.table(results);
    if (failed) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
