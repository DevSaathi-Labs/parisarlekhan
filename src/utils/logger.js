/**
 * @fileoverview Development-only logger for ParisarLekhan.
 * STRICT PRIVACY REQUIREMENT:
 * Never log document contents, filenames, passwords, extracted text, or binary buffers.
 * Only log high-level component transitions, diagnostic codes, and durations.
 */

const isDevelopment = process.env.NODE_ENV !== 'production';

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
      console.debug(`[${context}] ${message}`, meta);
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
      console.warn(`[${context}] ${message}`, meta);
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
    console.error(`[${context}] Error [${diagnosticCode}]: ${diagnosticDetails || 'No additional details'}`);
  },
});
