import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('out');
const PUBLIC_SW_PATH = path.resolve('public', 'sw.js');

async function buildServiceWorker() {
  if (fs.existsSync(PUBLIC_SW_PATH)) {
    fs.copyFileSync(PUBLIC_SW_PATH, path.join(OUT_DIR, 'sw.js'));
    console.log('[sw] Copied public/sw.js kill-switch to out/sw.js');
    return;
  }

  fs.writeFileSync(path.join(OUT_DIR, 'sw.js'), KILL_SWITCH_SW, 'utf8');
  console.log('[sw] Wrote kill-switch out/sw.js');
}

buildServiceWorker().catch((err) => {
  console.error('[workbox] Failed to generate service worker:', err);
  process.exit(1);
});
