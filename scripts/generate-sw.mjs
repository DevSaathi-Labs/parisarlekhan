import fs from 'node:fs';
import path from 'node:path';
import { generateSW } from 'workbox-build';

const OUT_DIR = path.resolve('out');
const CACHE_VERSION = 'v2';

const KILL_SWITCH_SW = `/* ParisarLekhan Service Worker Kill Switch */
self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((clients) => {
        for (const client of clients) {
          client.navigate(client.url);
        }
      })
  );
});
`;

async function buildServiceWorker() {
  if (process.env.NEXT_PUBLIC_SW_KILL === '1') {
    fs.writeFileSync(path.join(OUT_DIR, 'sw.js'), KILL_SWITCH_SW, 'utf8');
    console.log('[workbox] NEXT_PUBLIC_SW_KILL=1 active: wrote kill-switch out/sw.js');
    return;
  }

  const shellHtmlFiles = ['index.html', 'tools.html'].filter((rel) =>
    fs.existsSync(path.join(OUT_DIR, rel)),
  );
  const shellAssetGlobs = new Set([
    ...shellHtmlFiles,
    'fonts/*.woff2',
    'logo.png',
    'logo.webp',
    'favicon.ico',
  ]);

  for (const htmlRel of shellHtmlFiles) {
    const html = fs.readFileSync(path.join(OUT_DIR, htmlRel), 'utf8');
    const matches = html.matchAll(/(?:src|href)="\/(_next\/static\/[^"?#]+\.(?:js|css))"/g);
    for (const match of matches) {
      const assetRel = decodeURIComponent(match[1]);
      if (fs.existsSync(path.join(OUT_DIR, assetRel))) {
        shellAssetGlobs.add(assetRel);
      }
    }
  }

  const { count, size, warnings } = await generateSW({
    swDest: path.join(OUT_DIR, 'sw.js'),
    cacheId: `parisarlekhan-${CACHE_VERSION}`,
    globDirectory: OUT_DIR,
    globPatterns: [...shellAssetGlobs],
    globIgnores: [
      '**/*.br',
      '**/*.map',
      'workers/**',
      'sitemap.xml',
      'robots.txt',
      'sw-kill.js',
      'admin/**',
    ],
    skipWaiting: false,
    clientsClaim: false,
    cleanupOutdatedCaches: true,
    navigationPreload: false,
    navigateFallbackDenylist: [/sitemap\.xml$/, /robots\.txt$/, /sw-kill\.js$/, /\/admin\//],
    runtimeCaching: [
      {
        urlPattern: ({ url, request }) =>
          request.method === 'GET' &&
          url.pathname !== '/sitemap.xml' &&
          url.pathname !== '/robots.txt' &&
          (/\/workers\/.*\.mjs$/.test(url.pathname) || /\.wasm$/.test(url.pathname)),
        handler: 'StaleWhileRevalidate',
        options: {
          cacheName: `pl-workers-wasm-${CACHE_VERSION}`,
          expiration: {
            maxEntries: 20,
            maxAgeSeconds: 365 * 24 * 60 * 60,
          },
        },
      },
      {
        urlPattern: ({ url, request }) =>
          request.method === 'GET' &&
          /\/_next\/static\/.*\.(js|css|woff2)$/.test(url.pathname),
        handler: 'StaleWhileRevalidate',
        options: {
          cacheName: `pl-engines-${CACHE_VERSION}`,
          expiration: {
            maxEntries: 120,
            maxAgeSeconds: 365 * 24 * 60 * 60,
          },
        },
      },
      {
        urlPattern: ({ url, request }) =>
          request.method === 'GET' &&
          /\/tools(\/[^/]+)?(\.html)?$/.test(url.pathname),
        handler: 'StaleWhileRevalidate',
        options: {
          cacheName: `pl-tool-pages-${CACHE_VERSION}`,
          expiration: {
            maxEntries: 40,
            maxAgeSeconds: 30 * 24 * 60 * 60,
          },
        },
      },
      {
        urlPattern: ({ url, request }) =>
          request.method === 'GET' &&
          /\.(?:png|jpg|jpeg|webp|svg|ico)$/.test(url.pathname),
        handler: 'StaleWhileRevalidate',
        options: {
          cacheName: `pl-images-${CACHE_VERSION}`,
          expiration: {
            maxEntries: 40,
            maxAgeSeconds: 30 * 24 * 60 * 60,
          },
        },
      },
    ],
  });

  if (warnings.length > 0) {
    console.warn('[workbox] Warnings:', warnings);
  }
  console.log(`[workbox] Generated out/sw.js (${CACHE_VERSION}) precaching ${count} app-shell files (${Math.round(size / 1024)} KB)`);
}

buildServiceWorker().catch((err) => {
  console.error('[workbox] Failed to generate service worker:', err);
  process.exit(1);
});
