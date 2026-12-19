import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { chromium, firefox, webkit } from 'playwright-core';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const OUT_DIR = path.resolve('out');
const CORPUS_DIR = path.resolve('benchmarks/corpus');
const RESULT_TIMEOUT_MS = 45_000;
const WORKSPACE_TIMEOUT_MS = 20_000;
const ABORTED_REQUEST_RE = /ERR_ABORTED|NS_BINDING_ABORTED|cancelled|aborted/i;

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

function resolveSafeOutFile(cleanUrl) {
  const relPath = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
  let candidate = path.resolve(OUT_DIR, relPath);
  if (candidate !== OUT_DIR && !candidate.startsWith(OUT_DIR + path.sep)) {
    return null;
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    const dirIndex = path.resolve(candidate, 'index.html');
    if (fs.existsSync(dirIndex)) candidate = dirIndex;
    else if (fs.existsSync(`${candidate}.html`)) candidate = `${candidate}.html`;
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
  const candidate = path.join(localAppData, 'ms-playwright', 'chromium-1248', 'chrome-win64', 'chrome.exe');
  if (fs.existsSync(candidate)) return candidate;
  return undefined;
}

async function createSmokeFixturePdfs() {
  const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'parisarlekhan-smoke-'));
  const make = async (name, label) => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (let i = 1; i <= 2; i++) {
      const page = doc.addPage([595, 842]);
      page.drawText(`ParisarLekhan ${label} Page ${i}`, { x: 60, y: 740, size: 16, font });
      page.drawText('ColA    ColB    1234', { x: 60, y: 680, size: 12, font });
    }
    const bytes = await doc.save();
    const fixturePath = path.join(fixtureDir, name);
    fs.writeFileSync(fixturePath, bytes);
    return fixturePath;
  };
  const corpusImage = path.join(CORPUS_DIR, 'sample.png');
  const corpusHtml = path.join(CORPUS_DIR, 'sample.html');
  const fallbackHtml = path.join(fixtureDir, 'sample.html');
  let htmlPath = corpusHtml;

  try {
    fs.accessSync(corpusHtml, fs.constants.R_OK);
  } catch {
    htmlPath = fallbackHtml;
    fs.writeFileSync(
      fallbackHtml,
      '<h1>ParisarLekhan Smoke Fixture</h1><p>Local HTML-to-PDF conversion fixture.</p>'
    );
  }

  return {
    pdfA: await make('parisarlekhan-smoke-a.pdf', 'Fixture A'),
    pdfB: await make('parisarlekhan-smoke-b.pdf', 'Fixture B'),
    compressPdf: fs.existsSync(path.join(CORPUS_DIR, '20mb-scanned.pdf'))
      ? path.join(CORPUS_DIR, '20mb-scanned.pdf')
      : path.join(fixtureDir, 'parisarlekhan-smoke-a.pdf'),
    image: fs.existsSync(corpusImage) ? corpusImage : path.resolve('public/logo.png'),
    html: htmlPath,
  };
}

async function runToolAndVerifyDownload(page, slug, fixtures) {
  // Wait for lazy next/dynamic workspace chunk to finish hydrating before querying inputs
  await page.getByText('Loading tool workspace...').waitFor({ state: 'hidden', timeout: WORKSPACE_TIMEOUT_MS }).catch(() => {});

  // Upload fixture
  const fileInput = page.locator('input[type="file"]').first();
  await fileInput.waitFor({ state: 'attached', timeout: WORKSPACE_TIMEOUT_MS });
  if (slug === 'jpg-to-pdf' || slug === 'scan-to-pdf') {
    await fileInput.setInputFiles(fixtures.image);
  } else if (slug === 'html-to-pdf') {
    await fileInput.setInputFiles(fixtures.html);
  } else if (slug === 'merge-pdf') {
    await fileInput.setInputFiles([fixtures.pdfA, fixtures.pdfB]);
  } else if (slug === 'compress-pdf') {
    await fileInput.setInputFiles(fixtures.compressPdf);
  } else {
    await fileInput.setInputFiles(fixtures.pdfA);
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
    await page.locator('main').getByText(/of 2 pages/i).first().waitFor({ state: 'visible', timeout: WORKSPACE_TIMEOUT_MS });
    const rangeInput = page.locator('#split-range-input').first();
    await rangeInput.fill('1');
  }

  if (slug === 'compress-pdf') {
    await page.getByText(path.basename(fixtures.compressPdf), { exact: true })
      .waitFor({ state: 'visible', timeout: WORKSPACE_TIMEOUT_MS });
  }

  // For crop-pdf, adjust crop width input after preview loads so a real crop box is applied
  if (slug === 'crop-pdf') {
    await page.waitForFunction(
      () => {
        const canvas = document.querySelector('main canvas');
        const inputs = [...document.querySelectorAll('main input[type="number"]')];
        return canvas?.width > 0 && canvas?.height > 0 && inputs.length >= 4 &&
          inputs.slice(-4).every((input) => Number(input.max) > 0);
      },
      null,
      { timeout: WORKSPACE_TIMEOUT_MS }
    );
    const numInput = page.locator('main input[type="number"]').nth(2);
    await numInput.waitFor({ state: 'visible', timeout: WORKSPACE_TIMEOUT_MS });
    await numInput.fill('200');
  }

  // For edit-pdf, wait for PdfPageEditor to mount its 2-page canvas so layout doesn't shift mid-click in WebKit
  if (slug === 'edit-pdf') {
    await page.locator('main').getByText(/\(2 Pages\)/i).first().waitFor({ state: 'visible', timeout: WORKSPACE_TIMEOUT_MS });
    await page.waitForFunction(
      () => [...document.querySelectorAll('main canvas')].some((c) => c.width > 0 && c.height > 0),
      null,
      { timeout: WORKSPACE_TIMEOUT_MS }
    );
  }

  const actionBtn = page.locator('main button').filter({ hasText: actionPatterns[slug] }).first();
  await actionBtn.waitFor({ state: 'visible', timeout: WORKSPACE_TIMEOUT_MS });
  // Query the live button rather than holding an ElementHandle across React re-renders
  await page.waitForFunction(
    ({ source, flags }) => {
      const rx = new RegExp(source, flags);
      const btn = [...document.querySelectorAll('main button')].find((el) => rx.test(el.textContent || ''));
      return Boolean(btn && !btn.disabled);
    },
    { source: actionPatterns[slug].source, flags: actionPatterns[slug].flags },
    { timeout: WORKSPACE_TIMEOUT_MS }
  );

  // Wait for either an automatic download (office tools) or ResultPanel's Download button
  await actionBtn.scrollIntoViewIfNeeded();
  const downloadPromise = page.waitForEvent('download', { timeout: RESULT_TIMEOUT_MS }).catch(() => null);
  await actionBtn.click();

  const resultDownloadBtn = page.locator('main').getByRole('button', { name: /^Download/i }).first();
  const resultDownloadLink = page.locator('main a[download]').first();
  const downloadOptions = [
    downloadPromise.then((d) => (d ? { type: 'auto', d } : null)),
    resultDownloadBtn.waitFor({ state: 'visible', timeout: RESULT_TIMEOUT_MS }).then(() => ({ type: 'btn' })).catch(() => null),
    resultDownloadLink.waitFor({ state: 'visible', timeout: RESULT_TIMEOUT_MS }).then(() => ({ type: 'link' })).catch(() => null),
  ];
  if (slug === 'compress-pdf') {
    downloadOptions.push(
      page.getByText('Document Already Optimized', { exact: true })
      .waitFor({ state: 'visible', timeout: RESULT_TIMEOUT_MS })
      .then(() => ({ type: 'optimized' }))
        .catch(() => null)
    );
  }

  let download = await Promise.race(downloadOptions);

  if (download?.type === 'optimized') {
    return { state: 'already-optimized', outputBytes: 0 };
  }

  if (!download) {
    const state = await page.locator('main').innerText().catch(() => '');
    throw new Error(`No download or ResultPanel appeared for ${slug}: ${state}`);
  }

  if (download.type === 'btn') {
    const [dl] = await Promise.all([
      page.waitForEvent('download', { timeout: RESULT_TIMEOUT_MS }),
      resultDownloadBtn.click(),
    ]);
    download = { type: 'auto', d: dl };
  } else if (download.type === 'link') {
    const [dl] = await Promise.all([
      page.waitForEvent('download', { timeout: RESULT_TIMEOUT_MS }),
      resultDownloadLink.click(),
    ]);
    download = { type: 'auto', d: dl };
  }

  const filePath = await download.d.path();
  const size = fs.statSync(filePath).size;
  if (size <= 0) {
    throw new Error(`Downloaded output for ${slug} is empty (0 bytes)`);
  }
  return { state: 'downloaded', outputBytes: size };
}

const MAX_TRANSIENT_TOOL_RETRIES = 1;
const TRANSIENT_ERROR_RE = /Timeout|Execution context was destroyed|Target .*closed|No download or ResultPanel appeared/i;

async function runSingleTool(context, label, baseUrl, slug, fixtures) {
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
    const errText = req.failure()?.errorText || '';
    if (!ABORTED_REQUEST_RE.test(errText)) {
      failedRequests.push(`${req.url()} (${errText})`);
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
    await page.goto(`${baseUrl}/tools/${slug}`, { waitUntil: 'load', timeout: 30000 });
    const h1 = await page.locator('h1').first().textContent({ timeout: WORKSPACE_TIMEOUT_MS });
    if (!h1) throw new Error('Missing <h1>');

    let outputBytes = 0;
    let expectedState = 'downloaded';

    if (DISABLED_TOOLS.has(slug)) {
      await page.getByText('Loading tool workspace...').waitFor({ state: 'hidden', timeout: WORKSPACE_TIMEOUT_MS }).catch(() => {});
      await page.getByText(/Under development/i).first().waitFor({ state: 'visible', timeout: WORKSPACE_TIMEOUT_MS });
      expectedState = 'expected-disabled';
    } else {
      const outcome = await runToolAndVerifyDownload(page, slug, fixtures);
      outputBytes = outcome.outputBytes;
      expectedState = outcome.state;
    }

    if (consoleErrors.length > 0) throw new Error(`Console errors: ${consoleErrors.join(' | ')}`);
    if (pageErrors.length > 0) throw new Error(`Page errors: ${pageErrors.join(' | ')}`);
    if (failedRequests.length > 0) throw new Error(`Failed requests: ${failedRequests.join(' | ')}`);
    if (networkViolations.length > 0) throw new Error(`Zero-upload violations: ${networkViolations.join(' | ')}`);

    return {
      browser: label,
      slug,
      state: expectedState,
      outputBytes,
      zeroUploads: true,
      ms: Math.round(performance.now() - t0),
      ok: true,
    };
  } finally {
    page.off('console', onConsole);
    page.off('pageerror', onPageError);
    page.off('requestfailed', onReqFailed);
    page.off('request', onRequest);
    await page.close();
  }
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
      serviceWorkers: 'block',
      ...(viewportOpts || {}),
    });

    for (const slug of ALL_24_TOOLS) {
      let lastErr = null;
      let outcome = null;

      for (let attempt = 0; attempt <= MAX_TRANSIENT_TOOL_RETRIES; attempt += 1) {
        try {
          outcome = await runSingleTool(context, label, baseUrl, slug, fixtures);
          break;
        } catch (err) {
          lastErr = err;
          if (attempt < MAX_TRANSIENT_TOOL_RETRIES && TRANSIENT_ERROR_RE.test(err.message)) {
            console.warn(`[smoke:${label}] RETRY ${slug} (${attempt + 1}/${MAX_TRANSIENT_TOOL_RETRIES}): ${err.message}`);
            continue;
          }
          break;
        }
      }

      if (outcome) {
        results.push(outcome);
        console.log(`[smoke:${label}] PASS ${slug} (${outcome.state}, ${outcome.outputBytes} B, ${outcome.ms} ms)`);
      } else {
        failed = true;
        results.push({
          browser: label,
          slug,
          state: `FAIL: ${lastErr.message}`,
          outputBytes: 0,
          zeroUploads: false,
          ms: 0,
          ok: false,
        });
        console.error(`[smoke:${label}] FAIL ${slug}: ${lastErr.message}`);
        if (process.env.GITHUB_ACTIONS) {
          console.error(`::error title=Smoke ${label}/${slug}::${lastErr.message.replace(/\r?\n/g, ' ')}`);
        }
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
