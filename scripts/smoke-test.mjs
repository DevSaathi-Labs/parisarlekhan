import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { chromium, firefox, webkit } from 'playwright-core';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const OUT_DIR = path.resolve('out');
const CORPUS_DIR = path.resolve('benchmarks/corpus');

const DISABLED_TOOLS = new Set([
  'word-to-pdf',
  'powerpoint-to-pdf',
  'excel-to-pdf',
  'protect-pdf',
]);

const AVAILABLE_TOOLS = [
  'merge-pdf',
  'split-pdf',
  'organize-pdf',
  'extract-pages',
  'remove-pages',
  'rotate-pdf',
  'crop-pdf',
  'resize-pdf',
  'compress-pdf',
  'add-page-numbers',
  'add-watermark',
  'edit-pdf',
  'pdf-to-jpg',
  'pdf-to-png',
  'jpg-to-pdf',
  'scan-to-pdf',
  'pdf-to-word',
  'pdf-to-powerpoint',
  'pdf-to-excel',
  'html-to-pdf',
];

const ALL_24_TOOLS = [...AVAILABLE_TOOLS, ...DISABLED_TOOLS];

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
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.ico': 'image/x-icon',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let cleanUrl;
      try {
        cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      } catch {
        res.statusCode = 400;
        res.end('Bad request');
        return;
      }
      let filePath = path.resolve(OUT_DIR, `.${cleanUrl === '/' ? '/index.html' : cleanUrl}`);
      const relativePath = path.relative(OUT_DIR, filePath);
      if (relativePath === '..' || relativePath.startsWith(`..${path.sep}`) || path.isAbsolute(relativePath)) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        const dirIndex = path.join(filePath, 'index.html');
        if (fs.existsSync(dirIndex)) filePath = dirIndex;
        else if (fs.existsSync(`${filePath}.html`)) filePath = `${filePath}.html`;
      } else if (!fs.existsSync(filePath) && fs.existsSync(`${filePath}.html`)) {
        filePath = `${filePath}.html`;
      }
      if (!fs.existsSync(filePath)) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.setHeader('Content-Type', contentType);
      if (ext === '.js' || ext === '.mjs') {
        res.setHeader('Access-Control-Allow-Origin', '*');
      }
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
  const candidate = path.join(localAppData, 'ms-playwright', 'chromium-1248', 'chrome-win64', 'chrome.exe');
  if (fs.existsSync(candidate)) return candidate;
  return undefined;
}

async function createSmokeFixturePdfs() {
  const make = async (name, label) => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (let i = 1; i <= 2; i++) {
      const page = doc.addPage([595, 842]);
      page.drawText(`ParisarLekhan ${label} Page ${i}`, { x: 60, y: 740, size: 16, font });
      page.drawText('ColA    ColB    1234', { x: 60, y: 680, size: 12, font });
    }
    const bytes = await doc.save();
    const fixturePath = path.join(os.tmpdir(), name);
    fs.writeFileSync(fixturePath, bytes);
    return fixturePath;
  };
  return {
    pdfA: await make('parisarlekhan-smoke-a.pdf', 'Fixture A'),
    pdfB: await make('parisarlekhan-smoke-b.pdf', 'Fixture B'),
  };
}

async function runToolAndVerifyDownload(page, slug, fixtures) {
  // Upload fixture
  const fileInput = page.locator('input[type="file"]').first();
  const hasFileInput = (await fileInput.count()) > 0;

  if (hasFileInput) {
    if (slug === 'jpg-to-pdf' || slug === 'scan-to-pdf') {
      await fileInput.setInputFiles(path.join(CORPUS_DIR, 'sample.png'));
    } else if (slug === 'html-to-pdf') {
      await fileInput.setInputFiles(path.join(CORPUS_DIR, 'sample.html'));
    } else if (slug === 'merge-pdf') {
      await fileInput.setInputFiles([fixtures.pdfA, fixtures.pdfB]);
    } else if (slug === 'compress-pdf') {
      await fileInput.setInputFiles(path.join(CORPUS_DIR, '20mb-scanned.pdf'));
    } else {
      await fileInput.setInputFiles(fixtures.pdfA);
    }
  }

  // Tool-specific primary action button
  const actionPatterns = {
    'merge-pdf': /Merge/i,
    'split-pdf': /Extract \d+ Selected|Remove \d+ Page/i,
    'organize-pdf': /Save Document/i,
    'extract-pages': /Extract \d+ Selected|Remove \d+ Page/i,
    'remove-pages': /Save Document/i,
    'rotate-pdf': /Rotate|Apply/i,
    'crop-pdf': /Crop .* and export/i,
    'resize-pdf': /Resize|Apply/i,
    'compress-pdf': /Compress/i,
    'add-page-numbers': /Add Page Numbers|Apply/i,
    'add-watermark': /Add Watermark|Apply/i,
    'edit-pdf': /Apply|Save/i,
    'pdf-to-jpg': /Convert to JPG|Export/i,
    'pdf-to-png': /Convert to PNG|Export/i,
    'jpg-to-pdf': /Generate PDF/i,
    'scan-to-pdf': /Save|Create PDF|Export|Generate PDF|Compile/i,
    'pdf-to-word': /Convert to Word/i,
    'pdf-to-powerpoint': /Convert to PowerPoint/i,
    'pdf-to-excel': /Convert to Excel/i,
    'html-to-pdf': /Download Direct PDF/i,
  };

  // Wait for split/extract range input after PdfPreview loads (docPageCount > 0) and fill '1'
  if (slug === 'split-pdf' || slug === 'extract-pages') {
    await page.locator('main').getByText(/of 2 pages/i).first().waitFor({ state: 'visible', timeout: 15000 });
    const rangeInput = page.locator('#split-range-input').first();
    await rangeInput.fill('1');
  }

  // For crop-pdf, adjust crop width input after preview loads so a real crop box is applied
  if (slug === 'crop-pdf') {
    const numInput = page.locator('main input[type="number"]').nth(2);
    await numInput.waitFor({ state: 'visible', timeout: 15000 });
    await numInput.fill('200');
  }

  const actionBtn = page.locator('main button').filter({ hasText: actionPatterns[slug] }).first();
  await actionBtn.waitFor({ state: 'visible', timeout: 15000 });
  // Wait for button to become enabled (e.g. cropBox / PdfPreview initialization)
  await page.waitForFunction(
    (el) => !el.disabled,
    await actionBtn.elementHandle(),
    { timeout: 15000 }
  );

  // Wait for either an automatic download (office tools) or ResultPanel's Download button
  const downloadPromise = page.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await actionBtn.click();

  const resultDownloadBtn = page.locator('main').getByRole('button', { name: /^Download/i }).first();
  const resultDownloadLink = page.locator('main a[download]').first();

  let download = await Promise.race([
    downloadPromise.then((d) => (d ? { type: 'auto', d } : null)),
    resultDownloadBtn.waitFor({ state: 'visible', timeout: 15000 }).then(() => ({ type: 'btn' })).catch(() => null),
    resultDownloadLink.waitFor({ state: 'visible', timeout: 15000 }).then(() => ({ type: 'link' })).catch(() => null),
  ]);

  if (!download) {
    throw new Error(`No download or ResultPanel appeared for ${slug}`);
  }

  if (download.type === 'btn') {
    const [dl] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }),
      resultDownloadBtn.click(),
    ]);
    download = { type: 'auto', d: dl };
  } else if (download.type === 'link') {
    const [dl] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }),
      resultDownloadLink.click(),
    ]);
    download = { type: 'auto', d: dl };
  }

  const filePath = await download.d.path();
  const size = fs.statSync(filePath).size;
  if (size <= 0) {
    throw new Error(`Downloaded output for ${slug} is empty (0 bytes)`);
  }
  return size;
}

async function runPass(engine, browserName, baseUrl, fixtures, viewportOpts = null) {
  let browser;
  try {
    browser = await engine.launch({
      executablePath: browserName === 'chromium' ? findChromeExecutable() : undefined,
      headless: true,
      args: browserName === 'chromium' ? ['--no-sandbox', '--disable-dev-shm-usage'] : [],
    });
  } catch (err) {
    if (process.env.CI) throw err;
    console.warn(`[smoke] Skipping ${browserName} (not installed locally): ${err.message}`);
    return { results: [], failed: false, skipped: true };
  }

  const label = viewportOpts ? `${browserName}-mobile` : browserName;
  const results = [];
  let failed = false;

  try {
    const context = await browser.newContext({
      acceptDownloads: true,
      ...(viewportOpts || {}),
    });

    for (const slug of ALL_24_TOOLS) {
      const page = await context.newPage();
      const consoleErrors = [];
      const pageErrors = [];
      const failedRequests = [];
      const networkViolations = [];

      const onConsole = (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      };
      const onPageError = (err) => pageErrors.push(err.message);
      const onReqFailed = (req) => {
        if (!req.failure()?.errorText?.includes('ERR_ABORTED')) {
          failedRequests.push(`${req.url()} (${req.failure()?.errorText})`);
        }
      };
      const onRequest = (req) => {
        const url = req.url();
        if ((url.startsWith('http://') || url.startsWith('https://')) && !url.startsWith(baseUrl)) {
          networkViolations.push(`External request: ${url}`);
        }
        const postBuf = req.postDataBuffer();
        if (postBuf && postBuf.length > 0) {
          networkViolations.push(`Upload payload (${postBuf.length} bytes) to ${url}`);
        }
      };

      page.on('console', onConsole);
      page.on('pageerror', onPageError);
      page.on('requestfailed', onReqFailed);
      page.on('request', onRequest);

      const t0 = performance.now();
      try {
        await page.goto(`${baseUrl}/tools/${slug}`, { waitUntil: 'networkidle', timeout: 30000 });
        const h1 = await page.locator('h1').first().textContent();
        if (!h1) throw new Error('Missing <h1>');

        let outputBytes = 0;
        let expectedState = 'downloaded';

        if (DISABLED_TOOLS.has(slug)) {
          const underDevVisible = await page.getByText(/Under development/i).first().isVisible();
          if (!underDevVisible) throw new Error('Expected "Under development" notice');
          expectedState = 'expected-disabled';
        } else {
          outputBytes = await runToolAndVerifyDownload(page, slug, fixtures);
        }

        if (consoleErrors.length > 0) throw new Error(`Console errors: ${consoleErrors.join(' | ')}`);
        if (pageErrors.length > 0) throw new Error(`Page errors: ${pageErrors.join(' | ')}`);
        if (failedRequests.length > 0) throw new Error(`Failed requests: ${failedRequests.join(' | ')}`);
        if (networkViolations.length > 0) throw new Error(`Zero-upload violations: ${networkViolations.join(' | ')}`);

        results.push({
          browser: label,
          slug,
          state: expectedState,
          outputBytes,
          zeroUploads: true,
          ms: Math.round(performance.now() - t0),
          ok: true,
        });
        console.log(`[smoke:${label}] PASS ${slug} (${expectedState}, ${outputBytes} B, ${Math.round(performance.now() - t0)} ms)`);
      } catch (err) {
        failed = true;
        const diagnostics = [
          ...consoleErrors.map((error) => `Console: ${error}`),
          ...pageErrors.map((error) => `Page: ${error}`),
          ...failedRequests.map((request) => `Request: ${request}`),
          ...networkViolations.map((violation) => `Network: ${violation}`),
        ];
        const failureDetails = diagnostics.length > 0 ? ` | ${diagnostics.join(' | ')}` : '';
        results.push({
          browser: label,
          slug,
          state: `FAIL: ${err.message}${failureDetails}`,
          outputBytes: 0,
          zeroUploads: networkViolations.length === 0,
          ms: Math.round(performance.now() - t0),
          ok: false,
        });
        console.error(`[smoke:${label}] FAIL ${slug}: ${err.message}${failureDetails}`);
      } finally {
        page.off('console', onConsole);
        page.off('pageerror', onPageError);
        page.off('requestfailed', onReqFailed);
        page.off('request', onRequest);
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }

  return { results, failed, skipped: false };
}

async function run() {
  const fixtures = await createSmokeFixturePdfs();
  const { server, baseUrl } = await startStaticServer();
  const requested = (process.env.SMOKE_BROWSERS || 'chromium,firefox,webkit')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const runMobile = process.env.SMOKE_MOBILE !== '0';

  const engines = { chromium, firefox, webkit };
  const allResults = [];
  let failed = false;

  try {
    for (const browserName of requested) {
      const engine = engines[browserName];
      if (!engine) continue;
      const desktop = await runPass(engine, browserName, baseUrl, fixtures, null);
      allResults.push(...desktop.results);
      if (desktop.failed) failed = true;
    }

    if (runMobile) {
      const mobile = await runPass(chromium, 'chromium', baseUrl, fixtures, {
        viewport: { width: 390, height: 844 },
        isMobile: true,
      });
      allResults.push(...mobile.results);
      if (mobile.failed) failed = true;
    }

    console.table(allResults);
    if (failed) process.exitCode = 1;
  } finally {
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
