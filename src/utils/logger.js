/**
 * @fileoverview Development-only logger for ParisarLekhan.
 * STRICT PRIVACY REQUIREMENT:
 * Never log document contents, filenames, passwords, extracted text, or binary buffers.
 * Only log high-level component transitions, diagnostic codes, and durations.
 */

const isDevelopment = process.env.NODE_ENV !== 'production';

const SENSITIVE_KEY_RE =
  /^(?:password|pass|pwd|token|access_token|refresh_token|secret|authorization|cookie|set-cookie|jwt|api_?key|apikey|service_role|card|card_number|cvv|ssn)$/i;

/**
 * Recursively redacts secrets, tokens, passwords, and sensitive fields from log metadata.
 * @param {unknown} value
 * @returns {unknown}
 */
export function redactSensitiveData(value) {
  if (typeof value === 'string') {
    return value
      .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
      .replace(/sb_secret_[A-Za-z0-9_-]+/g, '[REDACTED_SECRET]')
      .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}/g, '[REDACTED_JWT]');
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SENSITIVE_KEY_RE.test(k) ? '[REDACTED]' : redactSensitiveData(v);
    }
    return out;
  }
  return value;
}

export const logger = Object.freeze({
  /**
   * Log high-level debug information in development only.
   * @param {string} context - The subsystem or operation identifier (e.g. 'merge', 'validator').
   * @param {string} message - Non-sensitive message describing the event.
   * @param {Record<string, unknown>} [meta] - Optional non-sensitive metadata (counts, sizes in bytes, codes).
   */
  debug(context, message, meta) {
    if (!isDevelopment) return;
    if (meta) {
      console.debug(`[${context}] ${message}`, redactSensitiveData(meta));
    } else {
      console.debug(`[${context}] ${message}`);
    }
  },

  /**
   * Log warning events in development only.
   * @param {string} context - The subsystem identifier.
   * @param {string} message - Non-sensitive warning message.
   * @param {Record<string, unknown>} [meta]
   */
  warn(context, message, meta) {
    if (!isDevelopment) return;
    if (meta) {
      console.warn(`[${context}] ${message}`, redactSensitiveData(meta));
    } else {
      console.warn(`[${context}] ${message}`);
    }
  },

  /**
   * Log diagnostic errors in development only.
   * @param {string} context - The subsystem identifier.
   * @param {string} diagnosticCode - Internal non-sensitive error code.
   * @param {string} [diagnosticDetails] - Technical failure reason (excluding user content).
   */
  error(context, diagnosticCode, diagnosticDetails) {
    if (!isDevelopment) return;
    const safeDetails = redactSensitiveData(diagnosticDetails || 'No additional details');
    console.error(`[${context}] Error [${diagnosticCode}]: ${safeDetails}`);
  },
});
