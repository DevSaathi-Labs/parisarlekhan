import { describe, it, expect } from 'vitest';
import { sanitizeHtml } from '@/operations/html-to-pdf.js';
import { validateInputFile } from '@/utils/file-validator.js';

describe('Phase 9 — Adversarial Probes (ReDoS, File Upload Abuse, XSS Payloads)', () => {
  it('handles 2000 repeated inline event attributes in sanitizeHtml without ReDoS (< 100ms)', () => {
    const evilHtml = `<div ${'onmouseover=a '.repeat(2000)}>test</div>`;
    const t0 = performance.now();
    const cleaned = sanitizeHtml(evilHtml);
    const elapsedMs = performance.now() - t0;

    expect(elapsedMs).toBeLessThan(100);
    expect(cleaned).not.toMatch(/\sonmouseover=/i);
  });

  it('rejects SVG-as-PNG double-extension spoofing and polyglot/fake files via magic bytes', async () => {
    const svgBytes = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    );
    const fakePng = new File([svgBytes], 'evil.svg.png', { type: 'image/png' });

    const res = await validateInputFile(fakePng, ['.png']);
    expect(res.isValid).toBe(false);
    expect(res.error).toBeTruthy();
  });

  it('strips nested/obfuscated script and event-handler XSS payloads in sanitizeHtml', () => {
    const payloads = [
      '<img src=x onerror=alert(1)>',
      '<a href="javascript:alert(1)">click</a>',
      '<iframe src="https://evil.example"></iframe>',
      '<object data="data:text/html,<script>alert(1)</script>"></object>',
    ];
    for (const payload of payloads) {
      const cleaned = sanitizeHtml(payload);
      expect(cleaned).not.toMatch(/onerror=|javascript:|<iframe|<object|<script/i);
    }
  });
});
