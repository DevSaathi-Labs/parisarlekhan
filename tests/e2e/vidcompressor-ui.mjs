import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

const OUT_DIR = path.resolve(process.cwd(), 'out');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let pathname = decodeURIComponent(reqUrl.pathname);
      if (pathname === '/') pathname = '/index.html';

      let filePath = path.join(OUT_DIR, pathname);
      if (!filePath.startsWith(OUT_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        const indexHtml = path.join(filePath, 'index.html');
        const dotHtml = `${filePath}.html`;
        if (fs.existsSync(indexHtml)) filePath = indexHtml;
        else if (fs.existsSync(dotHtml)) filePath = dotHtml;
      } else if (!fs.existsSync(filePath) && fs.existsSync(`${filePath}.html`)) {
        filePath = `${filePath}.html`;
      }

      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
    server.on('error', reject);
  });
}

async function launchBrowser() {
  const args = ['--autoplay-policy=no-user-gesture-required'];
  if (!process.env.CI) {
    try {
      return await chromium.launch({ channel: 'chrome', headless: true, args });
    } catch {
      // Fallback to Playwright bundled Chromium if Chrome channel is unavailable
    }
  }
  return chromium.launch({ headless: true, args });
}

async function run() {
  const { server, url } = await startStaticServer();
  const browser = await launchBrowser();

  const consoleErrors = [];
  const pageErrors = [];

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      acceptDownloads: true,
    });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto(`${url}/vidcompressor`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Compress video in your browser' }).waitFor({ timeout: 15000 });

    // Generate a real 1.2s 640x360 WebM video locally using Canvas + MediaRecorder
    const { videoBase64, hasAudioFixture } = await page.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      const canvasStream = canvas.captureStream(0);
      const videoTrack = canvasStream.getVideoTracks()[0];
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(canvasStream, { mimeType, videoBitsPerSecond: 1_500_000 });
      const chunks = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const done = new Promise((resolve) => {
        recorder.onstop = async () => {
          const blob = new Blob(chunks, { type: mimeType });
          const bytes = new Uint8Array(await blob.arrayBuffer());
          let binary = '';
          for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
          resolve({ videoBase64: btoa(binary), hasAudioFixture: false });
        };
      });

      recorder.start(100);
      for (let frame = 0; frame < 36; frame += 1) {
        ctx.fillStyle = frame % 2 === 0 ? '#0042FF' : '#111827';
        ctx.fillRect(0, 0, 640, 360);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(40 + frame * 12, 100, 120, 120);
        if (typeof videoTrack.requestFrame === 'function') videoTrack.requestFrame();
        await new Promise((r) => setTimeout(r, 34));
      }
      recorder.stop();
      canvasStream.getTracks().forEach((t) => t.stop());
      return done;
    });

    const tmpVideoPath = path.resolve(process.cwd(), 'tests', 'fixtures', 'e2e-sample-av.webm');
    fs.mkdirSync(path.dirname(tmpVideoPath), { recursive: true });
    fs.writeFileSync(tmpVideoPath, Buffer.from(videoBase64, 'base64'));

    try {
      const fileInput = page.locator('input[type="file"]');
      await fileInput.setInputFiles(tmpVideoPath);

      try {
        await page.waitForSelector('text=Detected video details', { timeout: 15000 });
        await page.waitForSelector('text=Compression settings', { timeout: 15000 });
      } catch {
        const body = await page.locator('body').innerText().catch(() => '');
        throw new Error(`Inspection missing. consoleErrors=${JSON.stringify(consoleErrors)} pageErrors=${JSON.stringify(pageErrors)} body=${body.slice(0, 600)}`);
      }

      // Verify audio track status matches fixture
      if (hasAudioFixture) {
        await page.waitForSelector('text=Audio track will be preserved', { timeout: 5000 });
      }

      // Confirm upscaling resolutions are disabled for 640x360 source
      const btn720 = page.getByRole('radio', { name: '720p', exact: true });
      if (!(await btn720.isDisabled())) {
        throw new Error('Expected 720p option to be disabled for 640x360 source');
      }

      // Select Smaller File preset and start compression
      await page.getByRole('radio', { name: /Smaller File/ }).click();
      await page.getByRole('button', { name: 'Compress video' }).click();

      // Verify progress bar renders during compression
      await page.locator('[role="progressbar"]').waitFor({ timeout: 15000 });

      // Wait for completion
      await page.waitForSelector('text=Compression complete', { timeout: 45000 });
      await page.waitForSelector('section[aria-label="Compressed output preview"] video');

      // Capture real browser download
      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('button', { name: /Download / }).click();
      const download = await downloadPromise;
      const downloadPath = await download.path();
      if (!downloadPath || fs.statSync(downloadPath).size === 0) {
        throw new Error('Downloaded compressed video file is empty');
      }

      // Reset to compress another video
      await page.getByRole('button', { name: 'Compress another video' }).click();
      await page.waitForSelector('text=Drop a video here or choose a file');

      // Responsive overflow checks (Tablet & Mobile)
      for (const vp of [
        { name: 'tablet', width: 768, height: 1024 },
        { name: 'mobile', width: 375, height: 812 },
      ]) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        if (overflow) {
          throw new Error(`Horizontal overflow detected at ${vp.name} (${vp.width}x${vp.height})`);
        }
      }

      // Verify DevSaathi Labs homepage integration (cards + footer link)
      await page.goto(`${url}/`, { waitUntil: 'networkidle' });
      const productCards = await page.locator('[data-product-id]').evaluateAll((els) =>
        els.map((e) => e.getAttribute('data-product-id')),
      );
      if (
        !productCards.includes('parisarlekhan') ||
        !productCards.includes('studo') ||
        !productCards.includes('vidcompressor')
      ) {
        throw new Error(`Missing product cards on homepage: ${JSON.stringify(productCards)}`);
      }
      const footerVidLinks = await page.locator('footer a[href="/vidcompressor"]').count();
      if (footerVidLinks < 1) {
        throw new Error('Missing VidCompressor link in footer Products column');
      }

      if (consoleErrors.length > 0 || pageErrors.length > 0) {
        throw new Error(
          `Runtime errors detected: consoleErrors=${JSON.stringify(consoleErrors)} pageErrors=${JSON.stringify(pageErrors)}`,
        );
      }

      console.log(
        JSON.stringify({
          ok: true,
          downloadedFilename: download.suggestedFilename(),
          downloadedBytes: fs.statSync(downloadPath).size,
          audioPreservedCheck: hasAudioFixture,
          homepageProductCards: productCards,
          footerVidLinks,
          viewportsChecked: ['1280x800', '768x1024', '375x812'],
        }),
      );
    } finally {
      if (fs.existsSync(tmpVideoPath)) fs.unlinkSync(tmpVideoPath);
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
