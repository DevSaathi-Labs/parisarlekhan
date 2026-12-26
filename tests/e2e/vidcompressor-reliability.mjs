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

async function createSampleWebmFile(page, outPath, frameCount = 45) {
  const b64 = await page.evaluate(async (frames) => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    const stream = canvas.captureStream(0);
    const track = stream.getVideoTracks()[0];
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_500_000 });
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
        resolve(btoa(binary));
      };
    });
    recorder.start(100);
    for (let i = 0; i < frames; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#0042FF' : '#111827';
      ctx.fillRect(0, 0, 640, 360);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(20 + (i % 25) * 18, 90, 120, 120);
      if (typeof track.requestFrame === 'function') track.requestFrame();
      await new Promise((r) => setTimeout(r, 34));
    }
    recorder.stop();
    stream.getTracks().forEach((t) => t.stop());
    return done;
  }, frameCount);
  fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
}

async function run() {
  const { server, url } = await startStaticServer();
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  const fixturesDir = path.resolve(process.cwd(), 'tests', 'fixtures');
  fs.mkdirSync(fixturesDir, { recursive: true });
  const webmPath = path.join(fixturesDir, 'rel-sample.webm');
  const mp4Path = path.join(fixturesDir, 'rel-sample.mp4');
  const corruptPath = path.join(fixturesDir, 'rel-corrupt.mp4');
  fs.writeFileSync(corruptPath, Buffer.from('not-a-valid-mp4-video-stream'));

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      acceptDownloads: true,
    });
    const page = await context.newPage();

    const networkLog = [];
    page.on('request', (req) => {
      networkLog.push({
        url: req.url(),
        method: req.method(),
        resourceType: req.resourceType(),
        postDataSize: req.postDataBuffer()?.length || 0,
      });
    });

    await page.goto(`${url}/vidcompressor`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Compress video in your browser' }).waitFor();

    await createSampleWebmFile(page, webmPath, 45);

    // 1. Corrupt file test + recovery
    await page.locator('input[type="file"]').setInputFiles(corruptPath);
    await page.waitForSelector('text=Unable to process video');
    await page.getByRole('button', { name: 'Choose another video' }).click();

    // 2. WebM VP9 -> MP4 H.264 compression + quality & playback verification
    const t0 = Date.now();
    await page.locator('input[type="file"]').setInputFiles(webmPath);
    await page.waitForSelector('text=Detected video details');
    await page.getByRole('radio', { name: /Balanced/ }).click();
    await page.getByRole('button', { name: 'Compress video' }).click();
    await page.waitForSelector('text=Compression complete', { timeout: 45000 });
    const webmToMp4Ms = Date.now() - t0;

    // Verify compressed output <video> playback & last frame seek
    const outputVideoMetrics = await page.evaluate(async () => {
      const video = document.querySelector('section[aria-label="Compressed output preview"] video');
      if (!video) return null;
      if (video.readyState < 1) {
        await new Promise((res) => video.addEventListener('loadedmetadata', res, { once: true }));
      }
      const duration = video.duration;
      video.currentTime = Math.max(0, duration - 0.1);
      await new Promise((res) => video.addEventListener('seeked', res, { once: true }));
      const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / (1024 * 1024)) : null;
      return {
        width: video.videoWidth,
        height: video.videoHeight,
        duration,
        seekedTime: video.currentTime,
        usedHeapMb: mem,
      };
    });

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Download MP4/ }).click();
    const download = await downloadPromise;
    await download.saveAs(mp4Path);
    const mp4Bytes = fs.statSync(mp4Path).size;

    // 3. Re-upload MP4 H.264 -> WebM VP9 (Higher Quality on already-compressed tiny clip -> checks larger-output warning)
    await page.getByRole('button', { name: 'Compress another video' }).click();
    await page.locator('input[type="file"]').setInputFiles(mp4Path);
    await page.waitForSelector('text=Detected video details');
    await page.getByRole('radio', { name: /Higher Quality/ }).click();
    await page.getByRole('radio', { name: /WebM/ }).click();
    await page.getByRole('button', { name: 'Compress video' }).click();
    await page.waitForSelector('text=Compression complete', { timeout: 45000 });
    const largerNoticeVisible = await page.locator('text=Larger by').isVisible();

    // 4. Cancel during compression -> immediately select another file and compress again
    await page.getByRole('button', { name: 'Compress another video' }).click();
    await page.locator('input[type="file"]').setInputFiles(webmPath);
    await page.waitForSelector('text=Compression settings');
    await page.getByRole('button', { name: 'Compress video' }).click();
    const cancelBtn = page.getByRole('button', { name: 'Cancel compression' });
    await cancelBtn.waitFor({ timeout: 10000 });
    await cancelBtn.click();
    await page.waitForSelector('text=Compression was canceled', { timeout: 10000 });

    // Select MP4 immediately after cancellation and compress
    await page.locator('input[type="file"]').setInputFiles(mp4Path);
    await page.waitForSelector('text=Compression settings');
    await page.getByRole('button', { name: 'Compress video' }).click();
    await page.waitForSelector('text=Compression complete', { timeout: 45000 });

    // 5. Unsupported browser UI check
    const unsupportedCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const unsupportedPage = await unsupportedCtx.newPage();
    await unsupportedPage.addInitScript(() => {
      Object.defineProperty(window, 'Worker', { value: undefined, configurable: true });
    });
    await unsupportedPage.goto(`${url}/vidcompressor`, { waitUntil: 'networkidle' });
    await unsupportedPage.waitForSelector('text=Video compression is not supported in this browser');
    await unsupportedCtx.close();

    // Privacy check across all requests in main context
    const originPrefix = url;
    const externalRequests = networkLog.filter((r) => !r.url.startsWith(originPrefix) && !r.url.startsWith('blob:') && !r.url.startsWith('data:'));
    const nonGetRequests = networkLog.filter((r) => r.method !== 'GET' && r.method !== 'HEAD');

    if (externalRequests.length > 0 || nonGetRequests.length > 0) {
      throw new Error(`Privacy check failed: external=${JSON.stringify(externalRequests)} nonGet=${JSON.stringify(nonGetRequests)}`);
    }

    console.log(
      JSON.stringify({
        ok: true,
        webmToMp4Ms,
        mp4Bytes,
        outputVideoMetrics,
        largerNoticeVisible,
        cancelAndRecoverPassed: true,
        unsupportedBrowserBannerPassed: true,
        privacy: {
          totalRequests: networkLog.length,
          externalRequests: externalRequests.length,
          nonGetRequests: nonGetRequests.length,
        },
      }),
    );
  } finally {
    for (const f of [webmPath, mp4Path, corruptPath]) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
