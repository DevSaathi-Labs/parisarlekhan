import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { serializeJsonLd } from '@/config/site.js';
import { wrapHtmlWithPrintStyles } from '@/operations/html-to-pdf.js';
import { redactSensitiveData } from '@/utils/logger.js';
import { validateBuildEnv } from '../../scripts/validate-env.mjs';

describe('Security Hardening & Dependency Hygiene', () => {
  it('escapes HTML-significant characters in serializeJsonLd to prevent script breakout XSS', () => {
    const payload = {
      name: '</script><script>alert("xss")</script>',
      note: 'a & b > c < d\u2028\u2029',
    };
    const serialized = serializeJsonLd(payload);
    expect(serialized).not.toContain('</script>');
    expect(serialized).not.toContain('<script>');
    expect(serialized).toContain('\\u003c/script\\u003e');
    expect(serialized).toContain('\\u0026');
    expect(serialized).toContain('\\u003e');
    expect(serialized).toContain('\\u2028');
    expect(serialized).toContain('\\u2029');
    expect(JSON.parse(serialized)).toEqual(payload);
  });

  it('enforces Content-Security-Policy and defense-in-depth HTTP headers in vercel.json', () => {
    const vercelConfig = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8'),
    );
    const rootRule = vercelConfig.headers.find((rule) => rule.source === '/(.*)');
    expect(rootRule).toBeTruthy();

    const headerMap = Object.fromEntries(rootRule.headers.map((h) => [h.key, h.value]));
    expect(headerMap['Content-Security-Policy-Report-Only']).toBeUndefined();
    expect(headerMap['Content-Security-Policy']).toContain("default-src 'self'");
    expect(headerMap['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(headerMap['Content-Security-Policy']).toContain("object-src 'none'");
    expect(headerMap['Content-Security-Policy']).toContain("base-uri 'self'");
    expect(headerMap['Strict-Transport-Security']).toContain('includeSubDomains');
    expect(headerMap['X-Frame-Options']).toBe('DENY');
    expect(headerMap['X-Content-Type-Options']).toBe('nosniff');
    expect(headerMap['Cross-Origin-Opener-Policy']).toBe('same-origin');
    expect(headerMap['Cross-Origin-Resource-Policy']).toBe('same-origin');
    expect(headerMap['X-Permitted-Cross-Domain-Policies']).toBe('none');
    expect(headerMap['X-DNS-Prefetch-Control']).toBe('off');
  });

  it('configures Next.js without X-Powered-By header or production source maps', () => {
    const nextConfig = fs.readFileSync(path.resolve(process.cwd(), 'next.config.js'), 'utf8');
    expect(nextConfig).toContain('poweredByHeader: false');
    expect(nextConfig).toContain('productionBrowserSourceMaps: false');
  });

  it('enforces patched dependency baselines, Dependabot config, and CI audit gate', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.dependencies.next).toMatch(/^\^16\./);
    expect(pkg.devDependencies.vitest).toMatch(/^\^5\./);
    expect(pkg.overrides?.['workbox-build']?.glob).toMatch(/^\^15\./);

    const dependabotYml = fs.readFileSync(
      path.resolve(process.cwd(), '.github/dependabot.yml'),
      'utf8',
    );
    expect(dependabotYml).toContain('package-ecosystem: "npm"');
    expect(dependabotYml).toContain('package-ecosystem: "github-actions"');

    const ciYml = fs.readFileSync(
      path.resolve(process.cwd(), '.github/workflows/ci.yml'),
      'utf8',
    );
    expect(ciYml).toContain('permissions:');
    expect(ciYml).toContain('contents: read');
    expect(ciYml).toContain('npm audit --audit-level=high');
  });

  it('neutralizes CSS injection in wrapHtmlWithPrintStyles options', () => {
    const html = wrapHtmlWithPrintStyles('<p>Test</p>', {
      pageSize: 'A4; } body { background: url(https://evil.example) } @page { size: A4',
      orientation: 'portrait}</style><script>alert(1)</script>',
      marginMm: '10mm; } body { color: red',
    });
    expect(html).toContain('@page { size: A4 portrait; margin: 15mm; }');
    expect(html).not.toContain('evil.example');
    expect(html).not.toContain('<script>alert(1)</script>');
  });

  it('rejects service_role keys, non-HTTPS URLs, and debug=true in production env', () => {
    const fakeServiceJwt = [
      Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url'),
      Buffer.from('{"role":"service_role"}').toString('base64url'),
      'sig',
    ].join('.');

    expect(() =>
      validateBuildEnv({ NODE_ENV: 'production', NEXT_PUBLIC_SUPABASE_ANON_KEY: fakeServiceJwt }),
    ).toThrow(/service_role/);

    expect(() =>
      validateBuildEnv({ NODE_ENV: 'production', NEXT_PUBLIC_DEBUG: 'true' }),
    ).toThrow(/NEXT_PUBLIC_DEBUG/);

    expect(() =>
      validateBuildEnv({ NODE_ENV: 'production', NEXT_PUBLIC_SITE_URL: 'http://devsaathilabs.com' }),
    ).toThrow(/https:\/\//);

    expect(
      validateBuildEnv({
        NODE_ENV: 'production',
        NEXT_PUBLIC_SITE_URL: 'https://www.devsaathilabs.com',
      }),
    ).toBe(true);
  });

  it('redacts passwords, bearer tokens, JWTs, and sb_secret_ keys in logger metadata', () => {
    const redacted = redactSensitiveData({
      password: 'MySecretPassword123',
      authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.payload12345.sig6789',
      nested: {
        note: 'Leak check sb_secret_abc123456 and Bearer tok_987654321',
        token: 'raw-token',
      },
      safeCount: 42,
    });

    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.authorization).toBe('[REDACTED]');
    expect(redacted.nested.token).toBe('[REDACTED]');
    expect(redacted.nested.note).not.toContain('sb_secret_abc123456');
    expect(redacted.nested.note).not.toContain('tok_987654321');
    expect(redacted.safeCount).toBe(42);
  });
});
