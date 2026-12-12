/**
 * @fileoverview Strict URL validation, normalization, SSRF hostname filtering,
 * and plain-text sanitization helpers for Student Offers data and links.
 */

const MAX_URL_LENGTH = 2048;

const IPV4_REGEX = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

/**
 * Checks whether a hostname resolves structurally to loopback, private RFC1918,
 * link-local metadata, or internal hostnames to prevent SSRF and unsafe URLs.
 *
 * @param {string} hostname
 * @returns {boolean}
 */
export function isPrivateOrReservedHostname(hostname) {
  const host = String(hostname || '')
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '');

  if (!host) return true;

  if (
    host === 'localhost' ||
    host === 'localhost.localdomain' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  // Reject single-integer or hex/octal IP representations such as http://2130706433
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }

  // Check IPv6 unique-local (fc00::/7) and link-local (fe80::/10)
  if (host.includes(':')) {
    if (
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe8') ||
      host.startsWith('fe9') ||
      host.startsWith('fea') ||
      host.startsWith('feb') ||
      host.startsWith('::ffff:127.') ||
      host.startsWith('::ffff:10.') ||
      host.startsWith('::ffff:192.168.') ||
      host.startsWith('::ffff:169.254.')
    ) {
      return true;
    }
  }

  const ipv4 = IPV4_REGEX.exec(host);
  if (ipv4) {
    const octets = ipv4.slice(1).map((n) => Number(n));
    if (octets.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  }

  return false;
}

/**
 * Validates and normalizes an external HTTPS URL for brands, offer sources,
 * claim pages, and terms links.
 *
 * @param {string} rawUrl
 * @param {{
 *   allowLocalHttpDev?: boolean,
 *   stripHash?: boolean,
 *   stripTrackingParams?: boolean,
 * }} [options]
 * @returns {{ valid: boolean, url: string | null, hostname: string | null, error: string | null }}
 */
export function validateAndNormalizeHttpsUrl(rawUrl, options = {}) {
  const {
    allowLocalHttpDev = false,
    stripHash = true,
    stripTrackingParams = true,
  } = options;

  if (typeof rawUrl !== 'string') {
    return { valid: false, url: null, hostname: null, error: 'URL must be a string.' };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, url: null, hostname: null, error: 'URL is required.' };
  }

  if (trimmed.length > MAX_URL_LENGTH) {
    return {
      valid: false,
      url: null,
      hostname: null,
      error: `URL exceeds maximum length of ${MAX_URL_LENGTH} characters.`,
    };
  }

  // Reject control chars or whitespace inside URL
  if (/[\u0000-\u001F\u007F\s]/.test(trimmed)) {
    return {
      valid: false,
      url: null,
      hostname: null,
      error: 'URL contains whitespace or control characters.',
    };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, url: null, hostname: null, error: 'Malformed URL.' };
  }

  const isLocalDevHost =
    allowLocalHttpDev &&
    parsed.protocol === 'http:' &&
    (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');

  if (parsed.protocol !== 'https:' && !isLocalDevHost) {
    return {
      valid: false,
      url: null,
      hostname: null,
      error: 'Only HTTPS URLs are permitted.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      url: null,
      hostname: null,
      error: 'URL must not embed username or password credentials.',
    };
  }

  if (!isLocalDevHost && isPrivateOrReservedHostname(parsed.hostname)) {
    return {
      valid: false,
      url: null,
      hostname: null,
      error: 'Private, loopback, or internal hostnames are not allowed.',
    };
  }

  if (!isLocalDevHost && !parsed.hostname.includes('.')) {
    return {
      valid: false,
      url: null,
      hostname: null,
      error: 'URL hostname must include a valid public domain.',
    };
  }

  if (stripHash) {
    parsed.hash = '';
  }

  if (stripTrackingParams && parsed.search) {
    const keysToDelete = [];
    for (const key of parsed.searchParams.keys()) {
      const lower = key.toLowerCase();
      if (lower.startsWith('utm_') || lower === 'fbclid' || lower === 'gclid') {
        keysToDelete.push(key);
      }
    }
    for (const key of keysToDelete) {
      parsed.searchParams.delete(key);
    }
  }

  // Trim single trailing slash on origin-only root unless path has segments
  let normalized = parsed.toString();
  if (parsed.pathname === '/' && !parsed.search && !parsed.hash && normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1);
  }

  return {
    valid: true,
    url: normalized,
    hostname: parsed.hostname.toLowerCase(),
    error: null,
  };
}

/**
 * Strips ASCII control characters and angle brackets from plain-text fields
 * before storing or rendering.
 *
 * @param {string} value
 * @param {number} [maxLength=1000]
 * @returns {string}
 */
export function sanitizePlainText(value, maxLength = 1000) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}
