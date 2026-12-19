import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';
import lighthouse from 'lighthouse';
import { chromium } from 'playwright-core';
import { runLighthouseWithRetry } from './lighthouse-retry.mjs';
import { SITE_URL } from '../src/lib/seo.js';

const OUT_DIR = path.resolve('out');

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

const COMPRESSIBLE_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.wasm']);

function findInstalledChromium() {
  try {
    const defaultPath = chromium.executablePath();
    if (defaultPath && fs.existsSync(defaultPath)) {
      return { channel: 'chromium' };
    }
  } catch {
    // Fall back to cached local ms-playwright Chromium directories
  }

  const localAppData = process.env.LOCALAPPDATA || '';
  const msDir = path.join(localAppData, 'ms-playwright');
  if (fs.existsSync(msDir)) {
    for (const entry of fs.readdirSync(msDir).sort().reverse()) {
      if (entry.startsWith('chromium-')) {
        const winBin = path.join(msDir, entry, 'chrome-win64', 'chrome.exe');
        if (fs.existsSync(winBin)) return { executablePath: winBin };
      }
    }
  }

  return { channel: 'chromium' };
}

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
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' https: blob: data:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co blob: data:; worker-src 'self' blob:; frame-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'"
      );

      if (
        cleanUrl.startsWith('/_next/static/') ||
        cleanUrl.startsWith('/workers/') ||
        cleanUrl.startsWith('/fonts/') ||
        ext === '.wasm'
      ) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (cleanUrl === '/sw.js') {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      } else if (
        cleanUrl === '/logo.png' ||
        cleanUrl.startsWith('/favicon') ||
        cleanUrl === '/apple-touch-icon.png' ||
        cleanUrl.startsWith('/images/')
      ) {
        res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      }

      const data = fs.readFileSync(filePath);
      const acceptEncoding = String(req.headers['accept-encoding'] || '');
      if (COMPRESSIBLE_EXTS.has(ext) && acceptEncoding.includes('br')) {
        res.setHeader('Content-Encoding', 'br');
        res.setHeader('Vary', 'Accept-Encoding');
        res.end(zlib.brotliCompressSync(data));
      } else if (COMPRESSIBLE_EXTS.has(ext) && acceptEncoding.includes('gzip')) {
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.end(zlib.gzipSync(data));
      } else {
        res.end(data);
      }
    });

    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function verifySeoAndWebVitals(baseUrl, browser) {
  const routes = ['/', '/tools', '/tools/merge-pdf', '/tools/compress-pdf', '/tools/pdf-to-word'];
  const rows = [];
  let failed = false;

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  try {
    const seenCanonicals = new Set();
    for (const route of routes) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle' });
      await page.locator('h1').first().click().catch(() => {});
      await page.waitForTimeout(300);

      const meta = await page.evaluate(() => ({
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
        ogUrl: document.querySelector('meta[property="og:url"]')?.getAttribute('content') || '',
        ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute('content') || '',
        title: document.title || '',
        desc: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
        webVitals: window.__webVitals || {},
      }));

      const expectedCanonical = `${SITE_URL}${route === '/' ? '' : route}`;
      let canonicalHostOk = false;
      try {
        canonicalHostOk = new URL(meta.canonical).hostname !== 'example.com';
      } catch {
        canonicalHostOk = false;
      }
      const seoOk =
        meta.canonical === expectedCanonical &&
        meta.ogUrl === expectedCanonical &&
        canonicalHostOk &&
        meta.ogImage.startsWith(`${SITE_URL}/`) &&
        meta.title.length > 0 &&
        meta.desc.length > 0 &&
        !seenCanonicals.has(meta.canonical);
      seenCanonicals.add(meta.canonical);

      const lcp = meta.webVitals.LCP?.value ?? null;
      const cls = meta.webVitals.CLS?.value ?? 0;
      const inp = meta.webVitals.INP?.value ?? null;
      if (!seoOk || (lcp !== null && lcp > 2000) || cls > 0.1 || (inp !== null && inp > 200)) {
        failed = true;
      }

      rows.push({
        route,
        canonical: meta.canonical,
        seoOk,
        lcpMs: lcp !== null ? Math.round(lcp) : 'n/a',
        cls: Number(cls.toFixed(4)),
        inpMs: inp !== null ? Math.round(inp) : 'n/a',
      });
    }

    await page.goto(`${baseUrl}/tools`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const swStatus = await page.evaluate(async () => {
      const resp = await fetch('/sw.js', { cache: 'no-store' });
      const reg = 'serviceWorker' in navigator
        ? await navigator.serviceWorker.getRegistration('/')
        : null;
      return { killSwitchStatus: resp.status, swRegistered: Boolean(reg) };
    });
    console.log('[SW] Kill-switch status on /tools:', swStatus);
    if (swStatus.killSwitchStatus !== 200 || swStatus.swRegistered) failed = true;
  } finally {
    await context.close();
  }

  console.log('\n[SEO & web-vitals]');
  console.table(rows);
  return !failed;
}

function measureInitialJsGzipKB(route) {
  const rel = route === '/' ? 'index.html' : `${route.replace(/^\//, '')}.html`;
  const htmlPath = path.join(OUT_DIR, rel);
  if (!fs.existsSync(htmlPath)) return 0;
  const html = fs.readFileSync(htmlPath, 'utf8');
  const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/gi)].map((m) => m[1]);
  let total = 0;
  for (const s of srcs) {
    if (s.includes('polyfills-')) continue;
    const fp = path.join(OUT_DIR, decodeURIComponent(s.replace(/^\//, '')));
    if (fs.existsSync(fp)) {
      total += zlib.gzipSync(fs.readFileSync(fp)).length;
    }
  }
  return Number((total / 1024).toFixed(1));
}

const JS_BUDGET_KB = {
  '/': 165,
  '/tools': 170,
  '/tools/merge-pdf': 165,
  '/tools/compress-pdf': 165,
  '/tools/pdf-to-word': 165,
};

async function runLighthouseMobile4G(baseUrl, port) {
  const routes = ['/', '/tools', '/tools/merge-pdf', '/tools/compress-pdf', '/tools/pdf-to-word'];
  const lhRows = [];
  let failed = false;

  for (const route of routes) {
    const runnerResult = await runLighthouseWithRetry(lighthouse, `${baseUrl}${route}`, {
      port,
      logLevel: 'error',
      output: 'json',
      onlyCategories: ['performance', 'seo'],
      formFactor: 'mobile',
      throttlingMethod: 'simulate',
    });

    const lhr = runnerResult.lhr;
    if (lhr.runtimeError) {
      console.error(`[lhci] runtimeError on ${route}:`, lhr.runtimeError.message);
    }
    const lcpMs = Math.round(lhr.audits['largest-contentful-paint']?.numericValue ?? 0);
    const cls = Number((lhr.audits['cumulative-layout-shift']?.numericValue ?? 0).toFixed(4));
    const maxFidMs = Math.round(lhr.audits['max-potential-fid']?.numericValue ?? 0);
    const perfScore = Math.round((lhr.categories.performance?.score ?? 0) * 100);
    const seoScore = Math.round((lhr.categories.seo?.score ?? 0) * 100);
    const jsGzipKB = measureInitialJsGzipKB(route);
    const budgetKB = JS_BUDGET_KB[route] || 165;

    const ok =
      !lhr.runtimeError &&
      perfScore >= 90 &&
      lcpMs > 0 &&
      lcpMs <= 2500 &&
      cls <= 0.1 &&
      maxFidMs <= 200 &&
      jsGzipKB <= budgetKB;
    if (!ok) failed = true;

    lhRows.push({ route, perfScore, seoScore, lcpMs, cls, maxFidMs, jsGzipKB, budgetKB, ok });
  }

  console.log('\n[Lighthouse Mobile 4G Throttled]');
  console.table(lhRows);
  return !failed;
}

async function main() {
  const debugPort = 9225;
  const { server, baseUrl } = await startStaticServer();
  const browser = await chromium.launch({
    ...findInstalledChromium(),
    headless: true,
    args: [
      `--remote-debugging-port=${debugPort}`,
      '--no-sandbox',
      '--disable-dev-shm-usage',
    ],
  });

  try {
    const seoOk = await verifySeoAndWebVitals(baseUrl, browser);
    const lhOk = await runLighthouseMobile4G(baseUrl, debugPort);
    if (!seoOk || !lhOk) {
      process.exitCode = 1;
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
