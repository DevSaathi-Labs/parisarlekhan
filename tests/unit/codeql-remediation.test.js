import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {
  sanitizeHtml,
  parseHtmlContentBlocks,
  isSafeUrlValue,
} from '../../src/operations/html-to-pdf.js';
import { computeTextFingerprint } from '../../src/lib/offers/trust.js';
import { validateAndNormalizeHttpsUrl } from '../../src/utils/url-safety.js';
import {
  createSafeStaticServer,
  resolveContainedStaticPath,
} from '../../scripts/lib/safe-static-server.mjs';

function httpGet(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    }).on('error', reject);
  });
}

describe('CodeQL Remediation — Safe Static Server & Path Containment', () => {
  const tempDirs = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  function createFixtureRoot() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pl-safe-static-'));
    tempDirs.push(root);
    fs.writeFileSync(path.join(root, 'index.html'), '<h1>Home</h1>');
    fs.writeFileSync(path.join(root, 'about.html'), '<h1>About</h1>');
    fs.mkdirSync(path.join(root, 'sub'));
    fs.writeFileSync(path.join(root, 'sub', 'index.html'), '<h1>Sub</h1>');
    fs.mkdirSync(path.join(root, 'empty-dir'));
    return root;
  }

  it('resolves valid routes, trailing slash, and .html fallback', () => {
    const root = createFixtureRoot();
    expect(resolveContainedStaticPath(root, '/')).toMatchObject({
      ok: true,
      status: 200,
      path: path.join(fs.realpathSync(root), 'index.html'),
    });
    expect(resolveContainedStaticPath(root, '/about')).toMatchObject({
      ok: true,
      status: 200,
      path: path.join(fs.realpathSync(root), 'about.html'),
    });
    expect(resolveContainedStaticPath(root, '/sub/')).toMatchObject({
      ok: true,
      status: 200,
      path: path.join(fs.realpathSync(root), 'sub', 'index.html'),
    });
  });

  it('rejects traversal, encoded traversal, backslashes, NUL bytes, drive letters, and malformed percent encoding', () => {
    const root = createFixtureRoot();
    const maliciousPaths = [
      '/../package.json',
      '/%2e%2e/package.json',
      '/%252e%252e/package.json',
      '/sub/%2e%2e/%2e%2e/secret',
      '/sub\\..\\..\\secret',
      '/%5c..%5csecret',
      '/index.html%00.png',
      '/C:/Windows/System32/drivers/etc/hosts',
      '/%zz',
    ];
    for (const p of maliciousPaths) {
      const res = resolveContainedStaticPath(root, p);
      expect(res.ok).toBe(false);
    }
  });

  it('returns 404 for nonexistent files and 403/404 for directories without index.html', () => {
    const root = createFixtureRoot();
    expect(resolveContainedStaticPath(root, '/does-not-exist.txt')).toMatchObject({ ok: false, status: 404 });
    const dirRes = resolveContainedStaticPath(root, '/empty-dir');
    expect(dirRes.ok).toBe(false);
    expect([403, 404]).toContain(dirRes.status);
  });

  it('rejects symlinks escaping the root directory when symlinks are permitted', () => {
    const root = createFixtureRoot();
    const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pl-outside-'));
    tempDirs.push(outsideDir);
    const outsideFile = path.join(outsideDir, 'secret.txt');
    fs.writeFileSync(outsideFile, 'top-secret');

    const linkPath = path.join(root, 'escape.txt');
    let symlinkCreated = false;
    try {
      fs.symlinkSync(outsideFile, linkPath);
      symlinkCreated = true;
    } catch {
      symlinkCreated = false;
    }

    if (symlinkCreated) {
      const res = resolveContainedStaticPath(root, '/escape.txt');
      expect(res.ok).toBe(false);
    }
  });

  it('serves allowed files over HTTP and blocks traversal attempts', async () => {
    const root = createFixtureRoot();
    const { server, url } = await createSafeStaticServer(root);
    try {
      const okRes = await httpGet(`${url}/about`);
      expect(okRes.status).toBe(200);
      expect(okRes.body).toContain('About');

      const badRes = await httpGet(`${url}/%2e%2e/secret`);
      expect([403, 404]).toContain(badRes.status);

      const missingRes = await httpGet(`${url}/missing.html`);
      expect(missingRes.status).toBe(404);
    } finally {
      await new Promise((r) => server.close(r));
    }
  });
});

describe('CodeQL Remediation — HTML Sanitization & URL Validation', () => {
  it('strips nested, mixed-case, and malformed script/event/CSS payloads', () => {
    const payloads = [
      '<scr<script>ipt>alert(1)</script>',
      '<scRipt>alert(1)</script >',
      '<img src=x OnErRoR=alert(1)>',
      '<svg onload=alert(1)><circle cx="10" cy="10" r="5" /></svg>',
      '<a href="java&#x09;script:alert(1)">click</a>',
      '<a href="javascript:alert(1)">click</a>',
      '<iframe src="data:text/html,<script>alert(1)</script>"></iframe>',
      '<p style="width: expression(alert(1)); background: url(javascript:alert(1))">hi</p>',
      '<style>@import url("https://evil.example/x.css"); body { color: red; }</style>',
    ];

    for (const payload of payloads) {
      const clean = sanitizeHtml(payload);
      const lower = clean.toLowerCase();
      expect(lower).not.toContain('<script');
      expect(lower).not.toContain('javascript:');
      expect(lower).not.toContain('onerror');
      expect(lower).not.toContain('onload');
      expect(lower).not.toContain('<iframe');
      expect(lower).not.toContain('@import');
      expect(lower).not.toContain('expression(');
    }
    expect(sanitizeHtml('<scRipt>alert(1)</script >').toLowerCase()).not.toContain('alert(1)');
  });

  it('preserves safe structural HTML, tables, lists, and https links', () => {
    const safe = '<h1>Title</h1><p>Text with <strong>bold</strong> and <a href="https://devsaathilabs.com">link</a>.</p><ul><li>One</li></ul><table><tr><th>H</th></tr><tr><td>D</td></tr></table>';
    const clean = sanitizeHtml(safe);
    expect(clean).toContain('<h1>Title</h1>');
    expect(clean).toContain('<strong>bold</strong>');
    expect(clean).toContain('https://devsaathilabs.com');
    expect(clean).toContain('<table>');

    const blocks = parseHtmlContentBlocks(safe);
    expect(blocks.some((b) => b.text.includes('Title'))).toBe(true);
    expect(blocks.some((b) => b.text.includes('Text with bold'))).toBe(true);
  });

  it('rejects unsafe URL schemes and obfuscated URLs via WHATWG parser', () => {
    expect(isSafeUrlValue('https://devsaathilabs.com/docs')).toBe(true);
    expect(isSafeUrlValue('/tools/html-to-pdf')).toBe(true);
    expect(isSafeUrlValue('#section')).toBe(true);
    expect(isSafeUrlValue('javascript:alert(1)')).toBe(false);
    expect(isSafeUrlValue('  java\tscript:alert(1)')).toBe(false);
    expect(isSafeUrlValue('vbscript:msgbox(1)')).toBe(false);
    expect(isSafeUrlValue('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeUrlValue('https://user:pass@devsaathilabs.com')).toBe(false);
  });

  it('strips scripts and styles without regex pitfalls in computeTextFingerprint', () => {
    const fp1 = computeTextFingerprint('<p>Student Discount 50% off</p><script>bad()</script ><style>body{}</style >');
    const fp2 = computeTextFingerprint('Student Discount 50% off');
    expect(fp1).toBe(fp2);
  });

  it('validates HTTPS URLs strictly in url-safety', () => {
    expect(validateAndNormalizeHttpsUrl('https://devsaathilabs.com/studo').valid).toBe(true);
    expect(validateAndNormalizeHttpsUrl('http://devsaathilabs.com').valid).toBe(false);
    expect(validateAndNormalizeHttpsUrl('https://127.0.0.1/admin').valid).toBe(false);
    expect(validateAndNormalizeHttpsUrl('https://169.254.169.254/latest').valid).toBe(false);
    expect(validateAndNormalizeHttpsUrl('https://user:pass@devsaathilabs.com').valid).toBe(false);
  });
});
