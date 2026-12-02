/**
 * @fileoverview Cumulative input-size budget guard for JSZip-based archive generation.
 *
 * MEMORY CHARACTERISTICS:
 * - JSZip's `generateAsync({ type: 'blob' | 'uint8array' })` buffers the final compressed archive
 *   in JavaScript memory during serialization rather than streaming directly to disk.
 * - Therefore, ParisarLekhan enforces a strict cumulative uncompressed input budget (`MAX_ZIP_INPUT_BYTES`)
 *   BEFORE adding each entry, verifies the total again before `generateAsync`, enforces a secondary
 *   post-generation output size check, and relies on `concurrencyGuard` to permit at most one heavy
 *   packaging operation per browser tab.
 */

import JSZip from 'jszip';
import { MAX_ZIP_INPUT_BYTES } from '@/config/limits.js';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';

export { MAX_ZIP_INPUT_BYTES };

const ZIP_EXCEEDED_USER_MESSAGE =
  'The selected files exceed the 100 MB combined packaging limit. Please reduce your selection or process fewer files at a time.';

// Allow minimal ZIP header/directory framing overhead when incompressible payloads equal exact 100 MiB
const DEFAULT_ZIP_OUTPUT_OVERHEAD_BYTES = 1024 * 1024;

const utf8Encoder = new TextEncoder();

/**
 * Measures the byte size of supported synchronous JSZip payloads without unnecessary full copies.
 * Supports File/Blob (via `.size`), ArrayBuffer/SharedArrayBuffer (`.byteLength`),
 * TypedArray/DataView (`ArrayBuffer.isView`), and UTF-8 strings (`TextEncoder`).
 *
 * @param {unknown} payload
 * @returns {number} Non-negative safe integer byte count.
 */
export function measureZipPayloadBytes(payload) {
  if (payload === null || payload === undefined) {
    throw AppError.validation('Cannot package an empty or missing ZIP entry payload.', 'ERR_ZIP_INVALID_PAYLOAD');
  }

  // File / Blob (never allocate an ArrayBuffer copy just to measure)
  if (
    (typeof Blob !== 'undefined' && payload instanceof Blob) ||
    (typeof payload === 'object' &&
      typeof payload.size === 'number' &&
      typeof payload.arrayBuffer === 'function')
  ) {
    const size = payload.size;
    if (!Number.isSafeInteger(size) || size < 0) {
      throw AppError.validation('Invalid Blob or File size encountered while packaging.', 'ERR_ZIP_INVALID_PAYLOAD');
    }
    return size;
  }

  // TypedArray or DataView
  if (ArrayBuffer.isView(payload)) {
    const byteLength = payload.byteLength;
    if (!Number.isSafeInteger(byteLength) || byteLength < 0) {
      throw AppError.validation('Invalid typed array size encountered while packaging.', 'ERR_ZIP_INVALID_PAYLOAD');
    }
    return byteLength;
  }

  // ArrayBuffer / SharedArrayBuffer
  const tag = Object.prototype.toString.call(payload);
  if (
    payload instanceof ArrayBuffer ||
    tag === '[object ArrayBuffer]' ||
    tag === '[object SharedArrayBuffer]'
  ) {
    const byteLength = payload.byteLength;
    if (!Number.isSafeInteger(byteLength) || byteLength < 0) {
      throw AppError.validation('Invalid ArrayBuffer size encountered while packaging.', 'ERR_ZIP_INVALID_PAYLOAD');
    }
    return byteLength;
  }

  // UTF-8 string
  if (typeof payload === 'string') {
    return utf8Encoder.encode(payload).byteLength;
  }

  throw AppError.validation(
    'Unsupported data type encountered while packaging ZIP output.',
    'ERR_ZIP_UNSUPPORTED_PAYLOAD'
  );
}

/**
 * Safely resolves Promise-wrapped payloads before measuring bytes.
 *
 * @param {unknown} payloadOrPromise
 * @returns {Promise<{ payload: unknown, byteLength: number }>}
 */
export async function measureZipPayloadBytesAsync(payloadOrPromise) {
  const resolved =
    payloadOrPromise && typeof payloadOrPromise.then === 'function'
      ? await payloadOrPromise
      : payloadOrPromise;
  return {
    payload: resolved,
    byteLength: measureZipPayloadBytes(resolved),
  };
}

/**
 * Checks whether adding `additionalBytes` to `currentBytes` stays within `maxInputBytes`
 * without integer overflow.
 *
 * @param {number} currentBytes
 * @param {number} additionalBytes
 * @param {number} maxInputBytes
 * @param {string} context
 */
function assertWithinBudget(currentBytes, additionalBytes, maxInputBytes, context) {
  if (
    !Number.isSafeInteger(currentBytes) ||
    !Number.isSafeInteger(additionalBytes) ||
    additionalBytes < 0 ||
    additionalBytes > maxInputBytes ||
    !Number.isSafeInteger(currentBytes + additionalBytes) ||
    currentBytes + additionalBytes > maxInputBytes
  ) {
    logger.warn(context, 'ERR_ZIP_BUDGET_EXCEEDED', {
      currentBytes,
      additionalBytes,
      maxInputBytes,
    });
    throw AppError.validation(ZIP_EXCEEDED_USER_MESSAGE, 'ERR_ZIP_BUDGET_EXCEEDED');
  }
}

/**
 * Measures raw entry payloads inside a JSZip instance by inspecting `_data` / metadata when available,
 * used as a secondary defense-in-depth verification right before `generateAsync`.
 *
 * @param {any} zipInstance
 * @returns {number | null}
 */
function computeInternalZipEntryBytes(zipInstance) {
  if (!zipInstance || !zipInstance.files || typeof zipInstance.files !== 'object') {
    return null;
  }

  let total = 0;
  for (const entry of Object.values(zipInstance.files)) {
    if (!entry || entry.dir) continue;
    const raw = entry._data;
    if (raw === undefined || raw === null) continue;
    if (typeof raw === 'object' && typeof raw.uncompressedSize === 'number') {
      if (!Number.isSafeInteger(total + raw.uncompressedSize)) return Number.MAX_SAFE_INTEGER;
      total += raw.uncompressedSize;
    } else if (typeof raw === 'string' || ArrayBuffer.isView(raw) || raw instanceof ArrayBuffer) {
      const len = measureZipPayloadBytes(raw);
      if (!Number.isSafeInteger(total + len)) return Number.MAX_SAFE_INTEGER;
      total += len;
    }
  }
  return total;
}

/**
 * Creates an isolated, per-build budgeted JSZip session.
 * Each call initializes fresh byte accounting so failed or parallel builds never leak counters.
 *
 * @param {Object} [options]
 * @param {any} [options.ZipClass=JSZip] - Injectable JSZip constructor for testing.
 * @param {number} [options.maxInputBytes=MAX_ZIP_INPUT_BYTES]
 * @param {number} [options.maxOutputBytes]
 * @param {string} [options.context='zip-archive']
 */
export function createBudgetedZip({
  ZipClass = JSZip,
  maxInputBytes = MAX_ZIP_INPUT_BYTES,
  maxOutputBytes = maxInputBytes + DEFAULT_ZIP_OUTPUT_OVERHEAD_BYTES,
  context = 'zip-archive',
} = {}) {
  const zip = new ZipClass();
  let cumulativeInputBytes = 0;
  let entryCount = 0;
  const recordedEntryBytes = new Map();

  function commitEntry(name, payload, byteLength) {
    if (!name || typeof name !== 'string') {
      throw AppError.validation('A valid entry name is required for ZIP packaging.', 'ERR_ZIP_INVALID_NAME');
    }

    const previousBytes = recordedEntryBytes.get(name) || 0;
    const baseWithoutReplaced = Math.max(0, cumulativeInputBytes - previousBytes);
    assertWithinBudget(baseWithoutReplaced, byteLength, maxInputBytes, context);

    zip.file(name, payload);
    recordedEntryBytes.set(name, byteLength);
    cumulativeInputBytes = baseWithoutReplaced + byteLength;
    entryCount = recordedEntryBytes.size;
  }

  return {
    /**
     * Synchronously validates payload size against the cumulative budget before calling `zip.file`.
     */
    addEntry(name, payload) {
      if (payload && typeof payload.then === 'function') {
        throw AppError.validation(
          'Async ZIP entry payloads must be resolved via addEntryAsync before packaging.',
          'ERR_ZIP_ASYNC_PAYLOAD'
        );
      }
      const byteLength = measureZipPayloadBytes(payload);
      commitEntry(name, payload, byteLength);
      return byteLength;
    },

    /**
     * Resolves Promise payloads safely before measuring and committing against the budget.
     */
    async addEntryAsync(name, payloadOrPromise) {
      const { payload, byteLength } = await measureZipPayloadBytesAsync(payloadOrPromise);
      commitEntry(name, payload, byteLength);
      return byteLength;
    },

    /**
     * Re-verifies cumulative input bytes prior to serialization, calls `zip.generateAsync`,
     * and enforces a secondary post-generation output-size check.
     */
    async generate(generateOptions = { type: 'blob' }) {
      assertWithinBudget(0, cumulativeInputBytes, maxInputBytes, context);

      const inspectedBytes = computeInternalZipEntryBytes(zip);
      if (typeof inspectedBytes === 'number' && inspectedBytes > maxInputBytes) {
        logger.warn(context, 'ERR_ZIP_BUDGET_EXCEEDED_PRE_GEN', {
          inspectedBytes,
          maxInputBytes,
        });
        throw AppError.validation(ZIP_EXCEEDED_USER_MESSAGE, 'ERR_ZIP_BUDGET_EXCEEDED');
      }

      const output = await zip.generateAsync(generateOptions);
      const outputBytes = measureZipPayloadBytes(output);

      if (outputBytes > maxOutputBytes) {
        logger.warn(context, 'ERR_ZIP_OUTPUT_LIMIT_EXCEEDED', {
          outputBytes,
          maxOutputBytes,
        });
        throw AppError.validation(ZIP_EXCEEDED_USER_MESSAGE, 'ERR_ZIP_OUTPUT_LIMIT_EXCEEDED');
      }

      return output;
    },

    getStats() {
      return {
        cumulativeInputBytes,
        entryCount,
        maxInputBytes,
      };
    },
  };
}
