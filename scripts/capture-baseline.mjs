import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import lighthouse from 'lighthouse';
import { chromium } from 'playwright-core';
import { createSafeStaticServer } from './lib/safe-static-server.mjs';

const OUT_DIR = path.resolve('out');

const ROUTES = [
  '/',
  '/tools',
  '/tools/merge-pdf',
  '/tools/split-pdf',
  '/tools/compress-pdf',
  '/tools/jpg-to-pdf',
  '/tools/pdf-to-word',
  '/tools/pdf-to-jpg',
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

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.wasm']);

function findChromeExecutable() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const candidate = path.join(localAppData, 'ms-playwright', 'chromium-1248', 'chrome-win64', 'chrome.exe');
  return fs.existsSync(candidate) ? candidate : undefined;
}

function startStaticServer() {
  return createSafeStaticServer(OUT_DIR, {
    onBeforeSend: async ({ req, res, ext, fh }) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      if (cleanUrl.startsWith('/_next/static/') || cleanUrl.startsWith('/workers/') || cleanUrl.startsWith('/fonts/')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
      const data = await fh.readFile();
      const enc = String(req.headers['accept-encoding'] || '');
      if (COMPRESSIBLE.has(ext) && enc.includes('br')) {
        res.setHeader('Content-Encoding', 'br');
        res.end(zlib.brotliCompressSync(data));
        return true;
      }
      if (COMPRESSIBLE.has(ext) && enc.includes('gzip')) {
        res.setHeader('Content-Encoding', 'gzip');
        res.end(zlib.gzipSync(data));
        return true;
      }
      res.end(data);
      return true;
    },
  });
}

async function main() {
  const debugPort = 9226;
  const { server, baseUrl } = await startStaticServer();
  const browser = await chromium.launch({
    executablePath: findChromeExecutable(),
    headless: true,
    args: [`--remote-debugging-port=${debugPort}`, '--no-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();

    const webVitalsByRoute = {};
    for (const route of ROUTES) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle' });
      await page.locator('h1').first().click().catch(() => {});
      await page.waitForTimeout(300);
      webVitalsByRoute[route] = await page.evaluate(() => window.__webVitals || {});
    }
    await context.close();

    const entries = [];
    for (const route of ROUTES) {
      const res = await lighthouse(`${baseUrl}${route}`, {
        port: debugPort,
        logLevel: 'error',
        output: 'json',
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
        formFactor: 'mobile',
        throttlingMethod: 'simulate',
      });
      const lhr = res.lhr;
      const wv = webVitalsByRoute[route] || {};
      entries.push({
        route,
        lighthouse: {
          performance: Math.round((lhr.categories.performance?.score ?? 0) * 100),
          accessibility: Math.round((lhr.categories.accessibility?.score ?? 0) * 100),
          bestPractices: Math.round((lhr.categories['best-practices']?.score ?? 0) * 100),
          seo: Math.round((lhr.categories.seo?.score ?? 0) * 100),
          fcpMs: Math.round(lhr.audits['first-contentful-paint']?.numericValue ?? 0),
          lcpMs: Math.round(lhr.audits['largest-contentful-paint']?.numericValue ?? 0),
          cls: Number((lhr.audits['cumulative-layout-shift']?.numericValue ?? 0).toFixed(4)),
          tbtMs: Math.round(lhr.audits['total-blocking-time']?.numericValue ?? 0),
          maxPotentialFidMs: Math.round(lhr.audits['max-potential-fid']?.numericValue ?? 0),
        },
        webVitals: {
          lcpMs: wv.LCP?.value != null ? Math.round(wv.LCP.value) : null,
          fcpMs: wv.FCP?.value != null ? Math.round(wv.FCP.value) : null,
          cls: wv.CLS?.value != null ? Number(wv.CLS.value.toFixed(4)) : 0,
          ttfbMs: wv.TTFB?.value != null ? Math.round(wv.TTFB.value) : null,
        },
      });
    }

    const payload = {
      capturedAt: new Date().toISOString(),
      environment: 'Playwright Chromium + Lighthouse (mobile, simulated 4G throttling)',
      routes: entries,
    };

    const outJsonPath = process.env.BASELINE_OUT_JSON || 'BASELINE.json';
    const outMdPath = process.env.BASELINE_OUT_MD || 'BASELINE.md';
    fs.writeFileSync(outJsonPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');

    const md = [
      '# Lighthouse & Core Web Vitals Baseline',
      '',
      `- **Captured:** ${payload.capturedAt}`,
      `- **Profile:** ${payload.environment}`,
      '',
      '| Route | Perf | A11y | BP | SEO | LH FCP (ms) | LH LCP (ms) | LH TBT (ms) | LH Max FID (ms) | LH CLS | WV LCP (ms) | WV CLS |',
      '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
      ...entries.map(
        (e) =>
          `| \`${e.route}\` | ${e.lighthouse.performance} | ${e.lighthouse.accessibility} | ${e.lighthouse.bestPractices} | ${e.lighthouse.seo} | ${e.lighthouse.fcpMs} | ${e.lighthouse.lcpMs} | ${e.lighthouse.tbtMs} | ${e.lighthouse.maxPotentialFidMs} | ${e.lighthouse.cls} | ${e.webVitals.lcpMs ?? 'n/a'} | ${e.webVitals.cls} |`
      ),
      '',
    ];
    fs.writeFileSync(outMdPath, md.join('\n'), 'utf8');
    console.table(entries.map((e) => ({ route: e.route, ...e.lighthouse })));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
