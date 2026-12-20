import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

export const DEFAULT_STATIC_MIME_TYPES = {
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
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

function isContainedInRoot(realRoot, targetPath) {
  const rel = path.relative(realRoot, targetPath);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

export function resolveContainedStaticPath(rootDir, rawUrl) {
  const rawPathname = String(rawUrl || '/').split('?')[0].split('#')[0];
  if (!rawPathname || rawPathname.includes('\0') || rawPathname.includes('\\')) {
    return { ok: false, status: 400, path: null };
  }

  let decoded;
  try {
    decoded = decodeURIComponent(rawPathname);
  } catch {
    return { ok: false, status: 400, path: null };
  }

  if (decoded.includes('\0') || decoded.includes('\\')) {
    return { ok: false, status: 400, path: null };
  }

  const trimmed = decoded.replace(/^\/+/, '');
  if (/^[a-zA-Z]:/.test(trimmed)) {
    return { ok: false, status: 403, path: null };
  }

  const segments = trimmed.split('/').filter(Boolean);
  if (segments.some((seg) => seg === '..' || seg === '.')) {
    return { ok: false, status: 403, path: null };
  }

  let realRoot;
  try {
    realRoot = fs.realpathSync(rootDir);
  } catch {
    return { ok: false, status: 404, path: null };
  }

  const initialRel = segments.length === 0 ? 'index.html' : segments.join(path.sep);
  const candidate = path.resolve(realRoot, initialRel);
  if (!isContainedInRoot(realRoot, candidate)) {
    return { ok: false, status: 403, path: null };
  }

  const candidatesToTry = [
    candidate,
    path.resolve(candidate, 'index.html'),
    `${candidate}.html`,
  ];

  for (const attempt of candidatesToTry) {
    if (!isContainedInRoot(realRoot, attempt)) continue;
    try {
      const realAttempt = fs.realpathSync(attempt);
      if (!isContainedInRoot(realRoot, realAttempt)) {
        return { ok: false, status: 403, path: null };
      }
      const stat = fs.statSync(realAttempt);
      if (stat.isFile()) {
        return { ok: true, status: 200, path: realAttempt };
      }
    } catch {
      // Try next fallback candidate
    }
  }

  return { ok: false, status: 404, path: null };
}

export function createSafeStaticServer(rootDir, options = {}) {
  const { mimeTypes = DEFAULT_STATIC_MIME_TYPES, onBeforeSend } = options;

  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      const resolved = resolveContainedStaticPath(rootDir, req.url || '/');
      if (!resolved.ok || !resolved.path) {
        res.statusCode = resolved.status;
        res.end(resolved.status === 404 ? 'Not found' : 'Forbidden');
        return;
      }

      let fh = null;
      try {
        fh = await fs.promises.open(resolved.path, fs.constants.O_RDONLY);
        const stat = await fh.stat();
        if (!stat.isFile()) {
          await fh.close();
          res.statusCode = 403;
          res.end('Forbidden');
          return;
        }

        const ext = path.extname(resolved.path).toLowerCase();
        res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');

        if (typeof onBeforeSend === 'function') {
          const handled = await onBeforeSend({ req, res, filePath: resolved.path, ext, fh });
          if (handled) {
            await fh.close().catch(() => {});
            return;
          }
        }

        const stream = fh.createReadStream();
        stream.on('close', () => {
          fh?.close().catch(() => {});
        });
        stream.on('error', () => {
          fh?.close().catch(() => {});
          if (!res.headersSent) res.statusCode = 500;
          res.end('Read error');
        });
        stream.pipe(res);
      } catch {
        if (fh) await fh.close().catch(() => {});
        if (!res.headersSent) res.statusCode = 404;
        res.end('Not found');
      }
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({ server, port, url: `http://127.0.0.1:${port}`, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}
