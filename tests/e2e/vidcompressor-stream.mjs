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

async function run() {
  const { server, url } = await startServer();
  const browser = await chromium.launch({
    ...(process.env.CI ? {} : { channel: 'chrome' }),
    headless: true,
  });

  const outStreamPath = path.resolve(process.cwd(), 'tests', 'fixtures', 'stream-out.mp4');

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
    const page = await context.newPage();
    await page.goto(`${url}/vidcompressor`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Compress video in your browser' }).waitFor();

    await page.waitForSelector('text=Supports videos up to 1 GiB', { timeout: 10000 });
    const has1GiBBanner = await page.locator('text=Supports videos up to 1 GiB').first().isVisible();

    // Exercise real Mediabunny StreamTarget + FileSystemWritableFileStream (via OPFS FileSystemFileHandle)
    // inside Chromium, including MP4 random-access moov/header overwrites & backpressure.
    const streamResult = await page.evaluate(async (mbEntry) => {
      const mb = await import(mbEntry);
      const {
        Output,
        BufferTarget,
        StreamTarget,
        Mp4OutputFormat,
        CanvasSource,
        AudioBufferSource,
        Conversion,
        Input,
        ALL_FORMATS,
        BlobSource,
        QUALITY_HIGH,
        QUALITY_MEDIUM,
      } = mb;

      // 1. Build a real 2.0s 640x360 H.264+AAC MP4 input
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      const inTarget = new BufferTarget();
      const inOut = new Output({ format: new Mp4OutputFormat(), target: inTarget });
      const vSrc = new CanvasSource(canvas, { codec: 'avc', bitrate: QUALITY_HIGH });
      const aSrc = new AudioBufferSource({ codec: 'aac', bitrate: QUALITY_HIGH });
      inOut.addVideoTrack(vSrc, { frameRate: 30 });
      inOut.addAudioTrack(aSrc);
      await inOut.start();
      for (let i = 0; i < 60; i += 1) {
        ctx.fillStyle = i % 30 === 0 ? '#FA500F' : '#0042FF';
        ctx.fillRect(0, 0, 640, 360);
        await vSrc.add(i / 30, 1 / 30);
      }
      const sr = 48000;
      const ab = new AudioBuffer({ length: sr * 2, numberOfChannels: 1, sampleRate: sr });
      const ch = ab.getChannelData(0);
      for (let s = 0; s < ch.length; s += 1) ch[s] = 0.25 * Math.sin((2 * Math.PI * 440 * s) / sr);
      await aSrc.add(ab);
      await inOut.finalize();

      const inputFile = new File([inTarget.buffer], 'stream-input.mp4', { type: 'video/mp4' });

      // 2. Open a real FileSystemFileHandle + FileSystemWritableFileStream and run Mediabunny StreamTarget
      const root = await navigator.storage.getDirectory();
      const handle = await root.getFileHandle('stream-test-output.mp4', { create: true });
      const writable = await handle.createWritable();

      const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(inputFile) });
      const target = new StreamTarget(writable, { chunked: true, chunkSize: 8 * 1024 * 1024 });
      const output = new Output({ format: new Mp4OutputFormat(), target });

      const conversion = await Conversion.init({
        input,
        output,
        video: { codec: 'avc', bitrate: QUALITY_MEDIUM },
        audio: { codec: 'aac', bitrate: QUALITY_MEDIUM },
      });
      if (!conversion.isValid || conversion.discardedTracks.length > 0) {
        throw new Error('Conversion invalid for StreamTarget test');
      }
      const t0 = performance.now();
      await conversion.execute();
      const elapsedMs = Math.round(performance.now() - t0);
      input.dispose();

      const outFile = await handle.getFile();
      const outBytes = new Uint8Array(await outFile.arrayBuffer());
      let binary = '';
      for (let i = 0; i < outBytes.length; i += 1) binary += String.fromCharCode(outBytes[i]);
      const b64 = btoa(binary);

      await root.removeEntry('stream-test-output.mp4').catch(() => {});

      return {
        inputSize: inputFile.size,
        outputSize: outFile.size,
        elapsedMs,
        b64,
      };
    }, `${url}/__mb__/mediabunny.mjs`);

    fs.writeFileSync(outStreamPath, Buffer.from(streamResult.b64, 'base64'));

    // Independently inspect the streamed MP4 output in Node
    const input = new Input({
      formats: ALL_FORMATS,
      source: new BlobSource(new Blob([fs.readFileSync(outStreamPath)])),
    });
    const format = await input.getFormat();
    const duration = await input.computeDuration();
    const vTrack = await input.getPrimaryVideoTrack();
    const aTrack = await input.getPrimaryAudioTrack();
    const vDur = vTrack ? await vTrack.computeDuration() : null;
    const aDur = aTrack ? await aTrack.computeDuration() : null;
    const vCodec = vTrack ? await vTrack.getCodec() : null;
    const aCodec = aTrack ? await aTrack.getCodec() : null;
    input.dispose();

    console.log(
      JSON.stringify({
        ok: true,
        has1GiBBanner,
        inputSize: streamResult.inputSize,
        outputSize: streamResult.outputSize,
        elapsedMs: streamResult.elapsedMs,
        inspected: {
          container: format.name,
          duration,
          vCodec,
          aCodec,
          avDeltaSeconds: vDur && aDur ? Math.round(Math.abs(vDur - aDur) * 1000) / 1000 : null,
        },
      }),
    );
  } finally {
    if (fs.existsSync(outStreamPath)) fs.unlinkSync(outStreamPath);
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
