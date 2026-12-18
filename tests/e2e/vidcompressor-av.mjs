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

function startTestServer() {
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

async function generateRealAvFixture(page, url, kind, outPath) {
  const b64 = await page.evaluate(
    async ({ mbEntry, containerKind }) => {
      const mb = await import(mbEntry);
      const {
        Output,
        BufferTarget,
        Mp4OutputFormat,
        MovOutputFormat,
        WebMOutputFormat,
        CanvasSource,
        AudioBufferSource,
        QUALITY_HIGH,
      } = mb;

      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');

      const target = new BufferTarget();
      const format =
        containerKind === 'mov'
          ? new MovOutputFormat()
          : containerKind === 'webm'
            ? new WebMOutputFormat()
            : new Mp4OutputFormat();
      const output = new Output({ format, target });

      const vCodec = containerKind === 'webm' ? 'vp9' : 'avc';
      const aCodec = containerKind === 'webm' ? 'opus' : 'aac';

      const videoSource = new CanvasSource(canvas, { codec: vCodec, bitrate: QUALITY_HIGH });
      const audioSource = new AudioBufferSource({ codec: aCodec, bitrate: QUALITY_HIGH });
      output.addVideoTrack(videoSource, { frameRate: 30 });
      output.addAudioTrack(audioSource);

      await output.start();

      // 2.0 seconds at 30fps (60 frames) with distinct visual flash at t=0.0s & t=1.0s
      for (let i = 0; i < 60; i += 1) {
        const isMarker = i === 0 || i === 30;
        ctx.fillStyle = isMarker ? '#FA500F' : '#0042FF';
        ctx.fillRect(0, 0, 640, 360);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(40 + i * 8, 120, 90, 90);
        await videoSource.add(i / 30, 1 / 30);
      }

      // 2.0 seconds of 48 kHz mono audio with 440Hz sync marker beeps at t=0.0s & t=1.0s
      const sampleRate = 48000;
      const audioBuffer = new AudioBuffer({ length: sampleRate * 2, numberOfChannels: 1, sampleRate });
      const data = audioBuffer.getChannelData(0);
      for (let s = 0; s < data.length; s += 1) {
        const t = s / sampleRate;
        const inBeep = (t >= 0 && t < 0.15) || (t >= 1.0 && t < 1.15);
        data[s] = inBeep ? 0.35 * Math.sin(2 * Math.PI * 440 * t) : 0.01 * Math.sin(2 * Math.PI * 220 * t);
      }
      await audioSource.add(audioBuffer);

      await output.finalize();
      const bytes = new Uint8Array(target.buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
      return btoa(binary);
    },
    { mbEntry: `${url}/__mb__/mediabunny.mjs`, containerKind: kind },
  );

  fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
}

async function inspectOutputFile(filePath) {
  const buf = fs.readFileSync(filePath);
  const blob = new Blob([buf]);
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(blob) });
  try {
    const format = await input.getFormat();
    const totalDuration = await input.computeDuration();
    const vTrack = await input.getPrimaryVideoTrack();
    const aTrack = await input.getPrimaryAudioTrack();
    const vDuration = vTrack ? await vTrack.computeDuration().catch(() => null) : null;
    const aDuration = aTrack ? await aTrack.computeDuration().catch(() => null) : null;
    return {
      sizeBytes: buf.length,
      container: format.name,
      totalDuration,
      videoCodec: vTrack ? await vTrack.getCodec() : null,
      width: vTrack ? await vTrack.getDisplayWidth() : null,
      height: vTrack ? await vTrack.getDisplayHeight() : null,
      videoDuration: vDuration,
      audioCodec: aTrack ? await aTrack.getCodec() : null,
      audioDuration: aDuration,
      avDeltaSeconds:
        typeof vDuration === 'number' && typeof aDuration === 'number'
          ? Math.round(Math.abs(vDuration - aDuration) * 1000) / 1000
          : null,
    };
  } finally {
    input.dispose();
  }
}

async function compressThroughUi(page, filePath, presetLabel, targetFormatLabel, outDownloadPath) {
  await page.locator('input[type="file"]').setInputFiles(filePath);
  await page.waitForSelector('text=Detected video details', { timeout: 15000 });
  await page.waitForSelector('text=Audio track will be preserved', { timeout: 5000 });
  await page.getByRole('radio', { name: new RegExp(presetLabel) }).click();
  await page.getByRole('radio', { name: new RegExp(targetFormatLabel) }).click();
  await page.getByRole('button', { name: 'Compress video' }).click();
  await page.waitForSelector('text=Compression complete', { timeout: 45000 });

  const playback = await page.evaluate(async () => {
    const v = document.querySelector('section[aria-label="Compressed output preview"] video');
    if (!v) return null;
    if (v.readyState < 1) {
      await new Promise((r) => v.addEventListener('loadedmetadata', r, { once: true }));
    }
    return { duration: v.duration, width: v.videoWidth, height: v.videoHeight };
  });

  const dlPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download / }).click();
  const dl = await dlPromise;
  await dl.saveAs(outDownloadPath);

  await page.getByRole('button', { name: 'Compress another video' }).click();
  await page.waitForSelector('text=Drop a video here or choose a file');

  return playback;
}

async function run() {
  const { server, url } = await startTestServer();
  const browser = await chromium.launch({
    ...(process.env.CI ? {} : { channel: 'chrome' }),
    headless: true,
  });

  const fixturesDir = path.resolve(process.cwd(), 'tests', 'fixtures');
  const files = {
    inMp4: path.join(fixturesDir, 'av-in.mp4'),
    inMov: path.join(fixturesDir, 'av-in.mov'),
    inWebm: path.join(fixturesDir, 'av-in.webm'),
    outMp4Small: path.join(fixturesDir, 'av-out-small.mp4'),
    outMp4Bal: path.join(fixturesDir, 'av-out-bal.mp4'),
    outMp4High: path.join(fixturesDir, 'av-out-high.mp4'),
    outMov: path.join(fixturesDir, 'av-out-mov.mp4'),
    outWebm: path.join(fixturesDir, 'av-out-webm.webm'),
  };

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
    const page = await context.newPage();
    await page.goto(`${url}/vidcompressor`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Compress video in your browser' }).waitFor();

    await generateRealAvFixture(page, url, 'mp4', files.inMp4);
    await generateRealAvFixture(page, url, 'mov', files.inMov);
    await generateRealAvFixture(page, url, 'webm', files.inWebm);

    const results = {};

    for (const [key, preset, outPath] of [
      ['mp4_smaller', 'Smaller File', files.outMp4Small],
      ['mp4_balanced', 'Balanced', files.outMp4Bal],
      ['mp4_higher', 'Higher Quality', files.outMp4High],
    ]) {
      const playback = await compressThroughUi(page, files.inMp4, preset, 'MP4', outPath);
      const inputInfo = await inspectOutputFile(files.inMp4);
      const outputInfo = await inspectOutputFile(outPath);
      results[key] = { inputInfo, outputInfo, playback };
    }

    const movPlayback = await compressThroughUi(page, files.inMov, 'Balanced', 'MP4', files.outMov);
    results.mov_balanced = {
      inputInfo: await inspectOutputFile(files.inMov),
      outputInfo: await inspectOutputFile(files.outMov),
      playback: movPlayback,
    };

    const webmPlayback = await compressThroughUi(page, files.inWebm, 'Balanced', 'WebM', files.outWebm);
    results.webm_balanced = {
      inputInfo: await inspectOutputFile(files.inWebm),
      outputInfo: await inspectOutputFile(files.outWebm),
      playback: webmPlayback,
    };

    for (const [name, r] of Object.entries(results)) {
      if (!r.outputInfo.audioCodec) throw new Error(`Missing audio track in ${name}`);
      if (!r.outputInfo.videoCodec) throw new Error(`Missing video track in ${name}`);
      if (r.outputInfo.avDeltaSeconds !== null && r.outputInfo.avDeltaSeconds > 0.2) {
        throw new Error(`A/V duration drift too high in ${name}: ${r.outputInfo.avDeltaSeconds}s`);
      }
    }

    console.log(JSON.stringify({ ok: true, results }, null, 2));
  } finally {
    for (const p of Object.values(files)) {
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
