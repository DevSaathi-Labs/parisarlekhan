import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  isPrivateOrReservedHostname,
  sanitizePlainText,
  validateAndNormalizeHttpsUrl,
} from '@/utils/url-safety.js';
import {
  validateBrandPayload,
  validateOfferPayload,
  validateOfferReportPayload,
} from '@/lib/offers/validators.js';
import { OfferValidationError, listPublicOffers } from '@/lib/offers/repository.js';

describe('Phase 4 — Validation, Injection, SSRF, Rate-Limit & Body-Size Hardening', () => {
  it('rejects invalid payloads and enforces strict field validation', () => {
    expect(validateBrandPayload({ name: '', slug: 'BAD SLUG!', official_website_url: 'http://evil.com' }).valid).toBe(false);
    expect(validateOfferPayload({ name: 'A', slug: '../etc/passwd' }).valid).toBe(false);
    expect(validateOfferReportPayload({ offer_id: 'not-a-uuid', report_reason: 'invalid_reason' }).valid).toBe(false);
  });

  it('neutralizes PostgREST filter injection and HTML/script payloads', async () => {
    let capturedOr = '';
    let capturedLimit = 0;
    const queryDouble = {
      from() { return this; },
      select() { return this; },
      eq() { return this; },
      contains() { return this; },
      or(expr) {
        capturedOr = expr;
        return this;
      },
      order() { return this; },
      range(from, to) {
        capturedLimit = to - from + 1;
        return this;
      },
      then(resolve) {
        return resolve({ data: [], error: null, count: 0 });
      },
    };

    await listPublicOffers(
      { searchQuery: 'figma,id.eq.1,is_admin.eq.true:*()', limit: 9999 },
      queryDouble,
    );
    expect(capturedOr).not.toContain('id.eq.1');
    expect(capturedOr).not.toContain(':');
    expect(capturedLimit).toBeLessThanOrEqual(100);

    const cleanText = sanitizePlainText('<script>alert(1)</script>Hello\u0000World');
    expect(cleanText).not.toContain('<');
    expect(cleanText).not.toContain('>');
    expect(cleanText).not.toContain('\u0000');
    await expect(listPublicOffers({ countryCode: 'DROP TABLE' }, queryDouble)).rejects.toThrow(
      OfferValidationError,
    );
  });

  it('blocks SSRF against localhost, metadata IPs, IPv6 ULA/loopback, CGNAT, and integer/hex IPs', () => {
    const ssrfTargets = [
      'https://localhost/admin',
      'https://127.0.0.1/secret',
      'https://169.254.169.254/latest/meta-data/',
      'https://[::1]/',
      'https://[::ffff:127.0.0.1]/',
      'https://[fc00::1]/',
      'https://100.64.0.1/',
      'https://2130706433/',
      'https://0x7f000001/',
      'http://127.0.0.1/',
      'javascript:alert(1)',
    ];

    for (const url of ssrfTargets) {
      expect(validateAndNormalizeHttpsUrl(url).valid).toBe(false);
    }

    expect(isPrivateOrReservedHostname('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedHostname('::ffff:169.254.169.254')).toBe(true);
    expect(validateAndNormalizeHttpsUrl('https://education.github.com/pack').valid).toBe(true);
  });

  it('enforces body size limits, unknown-field rejection, and rate limits in Edge Functions', () => {
    const reportFn = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/submit-offer-report/index.ts'),
      'utf8',
    );
    const adminFn = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/admin-offers/index.ts'),
      'utf8',
    );
    const authShared = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/_shared/admin-auth.ts'),
      'utf8',
    );

    expect(reportFn).toContain('MAX_BODY_BYTES = 16_384');
    expect(reportFn).toContain('413');
    expect(reportFn).toContain('ALLOWED_KEYS');
    expect(reportFn).toContain('MAX_REPORTS_PER_HOUR = 5');

    expect(adminFn).toContain('MAX_BODY_BYTES = 65_536');
    expect(adminFn).toContain('413');
    expect(adminFn).toContain('MAX_ADMIN_WRITES_PER_MINUTE = 30');

    expect(authShared).toContain("ALLOWED_CORS_ORIGINS");
    expect(authShared).not.toContain("'Access-Control-Allow-Origin': '*'");
  });
});
