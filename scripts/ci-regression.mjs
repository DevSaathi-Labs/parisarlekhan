import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { chromium, firefox, webkit } from 'playwright-core';

const OUT_DIR = path.resolve('out');
const CORPUS_DIR = path.resolve('benchmarks/corpus');

const ALL_24_TOOLS = [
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
  'word-to-pdf',
  'powerpoint-to-pdf',
  'excel-to-pdf',
  'protect-pdf',
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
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

async function testToolRoute(page, baseUrl, slug) {
  const violations = [];
  const onRequest = (req) => {
    const url = req.url();
    if (url.startsWith('http://') || url.startsWith('https://')) {
      if (!url.startsWith(baseUrl)) {
        violations.push(`External request blocked: ${url}`);
      }
    }
    const postBuf = req.postDataBuffer();
    if (postBuf && postBuf.length > 0) {
      violations.push(`Unexpected upload payload (${postBuf.length} bytes) to ${url}`);
    }
  };

  page.on('request', onRequest);
  const t0 = performance.now();

  try {
    await page.goto(`${baseUrl}/tools/${slug}`, { waitUntil: 'networkidle', timeout: 30000 });
    const h1 = await page.locator('h1').first().textContent();
    if (!h1) throw new Error(`Missing <h1> on /tools/${slug}`);

    const fileInput = page.locator('input[type="file"]').first();
    const hasFileInput = (await fileInput.count()) > 0;

    if (hasFileInput) {
      const accept = (await fileInput.getAttribute('accept')) || '';
      if (accept.includes('image') || slug === 'jpg-to-pdf' || slug === 'scan-to-pdf') {
        await fileInput.setInputFiles(path.join(CORPUS_DIR, 'sample.png'));
      } else if (accept.includes('html') || slug === 'html-to-pdf') {
        await fileInput.setInputFiles(path.join(CORPUS_DIR, 'sample.html'));
      } else if (slug === 'merge-pdf') {
        await fileInput.setInputFiles([
          path.join(CORPUS_DIR, '1mb-text.pdf'),
          path.join(CORPUS_DIR, '100p-text.pdf'),
        ]);
      } else {
        await fileInput.setInputFiles(path.join(CORPUS_DIR, '1mb-text.pdf'));
      }
      await page.waitForTimeout(250);
    }

    const elapsedMs = Math.round(performance.now() - t0);
    if (violations.length > 0) {
      throw new Error(`Zero-upload policy violation on ${slug}: ${violations.join('; ')}`);
    }

    return { slug, status: 'pass', zeroUploads: true, ms: elapsedMs };
  } finally {
    page.off('request', onRequest);
  }
}

async function run() {
  const requested = (process.env.CI_BROWSERS || 'chromium')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const browserEngines = { chromium, firefox, webkit };
  const { server, baseUrl } = await startStaticServer();
  const allRows = [];
  let failed = false;

  try {
    for (const browserName of requested) {
      const engine = browserEngines[browserName];
      if (!engine) continue;

      let browser;
      try {
        browser = await engine.launch({
          executablePath: browserName === 'chromium' ? findChromeExecutable() : undefined,
          headless: true,
          args: browserName === 'chromium' ? ['--no-sandbox', '--disable-dev-shm-usage'] : [],
        });
      } catch (err) {
        if (process.env.CI) {
          throw err;
        }
        console.warn(`[ci-regression] Skipping ${browserName} (not installed locally): ${err.message}`);
        continue;
      }

      try {
        const context = await browser.newContext();
        const page = await context.newPage();

        for (const slug of ALL_24_TOOLS) {
          try {
            const res = await testToolRoute(page, baseUrl, slug);
            allRows.push({ browser: browserName, ...res });
          } catch (err) {
            failed = true;
            allRows.push({
              browser: browserName,
              slug,
              status: `FAIL: ${err.message}`,
              zeroUploads: false,
              ms: 0,
            });
          }
        }
      } finally {
        await browser.close();
      }
    }

    const mdLines = [
      '### 24-Tool Zero-Upload & Multi-Browser Regression Timings',
      '',
      '| Browser | Tool | Status | Zero Uploads | Time (ms) |',
      '| --- | --- | --- | --- | ---: |',
      ...allRows.map(
        (r) => `| ${r.browser} | \`/tools/${r.slug}\` | ${r.status} | ${r.zeroUploads ? 'PASS' : 'FAIL'} | ${r.ms} |`
      ),
    ];
    fs.writeFileSync('CI_TIMINGS.md', mdLines.join('\n') + '\n', 'utf8');
    console.table(allRows);

    if (failed) process.exitCode = 1;
  } finally {
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
