/**
 * @fileoverview Consistent error classification and user-actionable reporting for ParisarLekhan.
 * Prevents swallowing errors while shielding users from raw internal traces.
 */

/**
 * Categorical error codes for operational clarity.
 * @readonly
 * @enum {string}
 */
export const ErrorCategory = Object.freeze({
  VALIDATION: 'VALIDATION',
  UNSUPPORTED: 'UNSUPPORTED',
  PROCESSING: 'PROCESSING',
  CANCELLATION: 'CANCELLATION',
  UNEXPECTED: 'UNEXPECTED',
});

/**
 * Standardized application error model.
 */
export class AppError extends Error {
  /**
   * @param {Object} options
   * @param {string} options.category - One of ErrorCategory enum values.
   * @param {string} options.userMessage - Safe, actionable message suitable for UI display.
   * @param {string} [options.diagnosticCode] - Optional internal diagnostic code (e.g. 'ERR_MAGIC_BYTES').
   * @param {Error|null} [options.originalError] - Root cause error if applicable (never exposed to UI directly).
   */
  constructor({ category, userMessage, diagnosticCode = 'ERR_UNKNOWN', originalError = null }) {
    super(userMessage);
    this.name = 'AppError';
    this.category = category;
    this.userMessage = userMessage;
    this.diagnosticCode = diagnosticCode;
    this.errorId = `${diagnosticCode}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    this.originalError = originalError;
  }

  /**
   * Factory for file validation failures.
   * @param {string} message - User-actionable message.
   * @param {string} [code]
   */
  static validation(message, code = 'ERR_VALIDATION') {
    return new AppError({
      category: ErrorCategory.VALIDATION,
      userMessage: message,
      diagnosticCode: code,
    });
  }

  /**
   * Factory for unsupported formats or features.
   * @param {string} message - User-actionable message.
   * @param {string} [code]
   */
  static unsupported(message, code = 'ERR_UNSUPPORTED') {
    return new AppError({
      category: ErrorCategory.UNSUPPORTED,
      userMessage: message,
      diagnosticCode: code,
    });
  }

  /**
   * Factory for processing failures during PDF/image operations.
   * @param {string} message - User-actionable message.
   * @param {string} [code]
   * @param {Error} [originalError]
   */
  static processing(message, code = 'ERR_PROCESSING', originalError = null) {
    return new AppError({
      category: ErrorCategory.PROCESSING,
      userMessage: message,
      diagnosticCode: code,
      originalError,
    });
  }

  /**
   * Factory for user or worker task cancellation.
   * @param {string} [message]
   */
  static cancellation(message = 'The operation was cancelled.') {
    return new AppError({
      category: ErrorCategory.CANCELLATION,
      userMessage: message,
      diagnosticCode: 'ERR_CANCELLED',
    });
  }

  /**
   * Factory for unexpected errors.
   * @param {Error} [originalError]
   * @param {string} [code]
   */
  static unexpected(originalError = null, code = 'ERR_UNEXPECTED') {
    return new AppError({
      category: ErrorCategory.UNEXPECTED,
      userMessage: "An unexpected error occurred. We couldn't process this file. Check that it opens correctly on your device, then try again.",
      diagnosticCode: code,
      originalError,
    });
  }
}
