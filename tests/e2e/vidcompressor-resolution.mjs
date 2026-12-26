import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { ALL_FORMATS, BlobSource, Input } from 'mediabunny';

const OUT_DIR = path.resolve(process.cwd(), 'out');
const MB_DIR = path.resolve(process.cwd(), 'node_modules', 'mediabunny', 'dist', 'bundles');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let pathname = decodeURIComponent(reqUrl.pathname);
      let baseDir = OUT_DIR;
      if (pathname.startsWith('/__mb__/')) {
        baseDir = MB_DIR;
        pathname = pathname.slice('/__mb__/'.length);
      } else if (pathname === '/') {
        pathname = '/index.html';
      }
      let filePath = path.join(baseDir, pathname);
      if (!filePath.startsWith(baseDir)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        const idx = path.join(filePath, 'index.html');
        filePath = fs.existsSync(idx) ? idx : `${filePath}.html`;
      } else if (!fs.existsSync(filePath) && fs.existsSync(`${filePath}.html`)) {
        filePath = `${filePath}.html`;
      }
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        return res.end('Not found');
      }
      res.writeHead(200, { 'Content-Type': MIME_TYPES[path.extname(filePath)] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` }));
    server.on('error', reject);
  });
}

async function createMp4Fixture(page, mbUrl, width, height, rotateDegrees, withAudio, outPath) {
  const b64 = await page.evaluate(
    async ({ mbEntry, w, h, rot, audio }) => {
      const mb = await import(mbEntry);
      const {
        Output,
        BufferTarget,
        Mp4OutputFormat,
        CanvasSource,
        AudioBufferSource,
        QUALITY_HIGH,
      } = mb;

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');

      const target = new BufferTarget();
      const output = new Output({ format: new Mp4OutputFormat(), target });
      const vSrc = new CanvasSource(canvas, { codec: 'avc', bitrate: QUALITY_HIGH });
      output.addVideoTrack(vSrc, { frameRate: 30, rotation: rot });

      let aSrc = null;
      if (audio) {
        aSrc = new AudioBufferSource({ codec: 'aac', bitrate: QUALITY_HIGH });
        output.addAudioTrack(aSrc);
      }

      await output.start();
      for (let i = 0; i < 36; i += 1) {
        ctx.fillStyle = i % 15 === 0 ? '#FA500F' : '#0042FF';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(20, 20, Math.min(80, w / 3), Math.min(80, h / 3));
        await vSrc.add(i / 30, 1 / 30);
      }
      if (aSrc) {
        const sr = 48000;
        const ab = new AudioBuffer({ length: Math.round(sr * 1.2), numberOfChannels: 1, sampleRate: sr });
        const ch = ab.getChannelData(0);
        for (let s = 0; s < ch.length; s += 1) ch[s] = 0.2 * Math.sin((2 * Math.PI * 440 * s) / sr);
        await aSrc.add(ab);
      }
      await output.finalize();
      const bytes = new Uint8Array(target.buffer);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    },
    { mbEntry: mbUrl, w: width, h: height, rot: rotateDegrees, audio: withAudio },
  );
  fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
}

async function inspectInNode(filePath) {
  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(new Blob([fs.readFileSync(filePath)])),
  });
  try {
    const duration = await input.computeDuration();
    const v = await input.getPrimaryVideoTrack();
    const a = await input.getPrimaryAudioTrack();
    return {
      sizeBytes: fs.statSync(filePath).size,
      duration,
      width: v ? await v.getDisplayWidth() : 0,
      height: v ? await v.getDisplayHeight() : 0,
      rotation: v ? await v.getRotation() : 0,
      vCodec: v ? await v.getCodec() : null,
      aCodec: a ? await a.getCodec() : null,
    };
  } finally {
    input.dispose();
  }
}

async function run() {
  const { server, url } = await startServer();
  const browser = await chromium.launch({
    ...(process.env.CI ? {} : { channel: 'chrome' }),
    headless: true,
  });

  const dir = path.resolve(process.cwd(), 'tests', 'fixtures');
  const paths = {
    landscape: path.join(dir, 'res-landscape.mp4'),
    portrait: path.join(dir, 'res-portrait.mp4'),
    small: path.join(dir, 'res-small.mp4'),
    rotated: path.join(dir, 'res-rotated.mp4'),
    outLandscape480: path.join(dir, 'res-out-landscape-480.mp4'),
    outPortrait480: path.join(dir, 'res-out-portrait-480.mp4'),
    outRotated480: path.join(dir, 'res-out-rotated-480.mp4'),
  };

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
    const page = await context.newPage();
    await page.goto(`${url}/vidcompressor`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Compress video in your browser' }).waitFor();

    const mbUrl = `${url}/__mb__/mediabunny.mjs`;
    await createMp4Fixture(page, mbUrl, 1920, 1080, 0, true, paths.landscape);
    await createMp4Fixture(page, mbUrl, 720, 1280, 0, true, paths.portrait);
    await createMp4Fixture(page, mbUrl, 360, 640, 0, false, paths.small);
    await createMp4Fixture(page, mbUrl, 1280, 720, 90, false, paths.rotated);

    // 1. Landscape 1920x1080 -> select 480p, switch quality preset, verify 480p remains selected!
    await page.locator('input[type="file"]').setInputFiles(paths.landscape);
    await page.waitForSelector('text=Original (1920 × 1080)');
    await page.getByRole('radio', { name: '480p', exact: true }).click();
    await page.getByRole('radio', { name: /Smaller File/ }).click();
    const checked480 = await page.getByRole('radio', { name: '480p', exact: true }).getAttribute('aria-checked');
    if (checked480 !== 'true') throw new Error('Quality preset change overwrote selected resolution');

    await page.getByRole('button', { name: 'Compress video' }).click();
    await page.waitForSelector('text=Compression complete', { timeout: 45000 });
    const dl1 = page.waitForEvent('download');
    await page.getByRole('button', { name: /Download MP4/ }).click();
    await (await dl1).saveAs(paths.outLandscape480);
    const infoLandscape = await inspectInNode(paths.outLandscape480);
    if (infoLandscape.width !== 852 || infoLandscape.height !== 480 || infoLandscape.aCodec !== 'aac') {
      throw new Error(`Unexpected landscape 480p output: ${JSON.stringify(infoLandscape)}`);
    }

    // 2. Portrait 720x1280 -> 1080p disabled, 480p enabled -> compress to 480x852
    await page.getByRole('button', { name: 'Compress another video' }).click();
    await page.locator('input[type="file"]').setInputFiles(paths.portrait);
    await page.waitForSelector('text=Original (720 × 1280)');
    if (!(await page.getByRole('radio', { name: '1080p', exact: true }).isDisabled())) {
      throw new Error('Expected 1080p disabled for 720x1280 portrait');
    }
    await page.getByRole('radio', { name: '480p', exact: true }).click();
    await page.getByRole('button', { name: 'Compress video' }).click();
    await page.waitForSelector('text=Compression complete', { timeout: 45000 });
    const dl2 = page.waitForEvent('download');
    await page.getByRole('button', { name: /Download MP4/ }).click();
    await (await dl2).saveAs(paths.outPortrait480);
    const infoPortrait = await inspectInNode(paths.outPortrait480);
    if (infoPortrait.width !== 480 || infoPortrait.height !== 852 || infoPortrait.aCodec !== 'aac') {
      throw new Error(`Unexpected portrait 480p output: ${JSON.stringify(infoPortrait)}`);
    }

    // 3. Small 360x640 -> all preset resolutions disabled + recommendation message visible
    await page.getByRole('button', { name: 'Compress another video' }).click();
    await page.locator('input[type="file"]').setInputFiles(paths.small);
    await page.waitForSelector('text=Original (360 × 640)');
    await page.waitForSelector('text=This video is already below the available resolution presets.');
    for (const id of ['1080p', '720p', '480p']) {
      if (!(await page.getByRole('radio', { name: id, exact: true }).isDisabled())) {
        throw new Error(`Expected ${id} disabled for 360x640`);
      }
    }

    // 4. Rotated 90° (encoded 1280x720, display 720x1280) -> UI shows 720x1280, output stays portrait!
    await page.locator('input[type="file"]').setInputFiles(paths.rotated);
    await page.waitForSelector('text=Original (720 × 1280)');
    await page.getByRole('radio', { name: '480p', exact: true }).click();
    await page.getByRole('button', { name: 'Compress video' }).click();
    await page.waitForSelector('text=Compression complete', { timeout: 45000 });
    const dl3 = page.waitForEvent('download');
    await page.getByRole('button', { name: /Download MP4/ }).click();
    await (await dl3).saveAs(paths.outRotated480);
    const infoRotated = await inspectInNode(paths.outRotated480);
    if (infoRotated.width >= infoRotated.height) {
      throw new Error(`Expected rotated 90° video to remain portrait: ${JSON.stringify(infoRotated)}`);
    }

    console.log(
      JSON.stringify({
        ok: true,
        infoLandscape,
        infoPortrait,
        smallOriginalOnlyVerified: true,
        infoRotated,
      }),
    );
  } finally {
    for (const p of Object.values(paths)) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
