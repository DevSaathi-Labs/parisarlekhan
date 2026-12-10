/**
 * @fileoverview Streaming ZIP builder backed by `fflate`.
 * Uses level 0 (ZipPassThrough / STORE) for already-compressed formats (JPG, PNG, WebP, PDF)
 * and level 6 (ZipDeflate) for compressible payloads (XML, text, HTML).
 * Enforces the platform 100 MiB cumulative input budget.
 */

import { Zip, ZipPassThrough, ZipDeflate } from 'fflate';
import { MAX_ZIP_INPUT_BYTES } from '@/config/limits.js';
import { AppError } from '@/utils/error-model.js';

const STORE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf', '.zip']);
const utf8Encoder = new TextEncoder();

function shouldStoreUncompressed(filename) {
  const lower = String(filename || '').toLowerCase();
  const dot = lower.lastIndexOf('.');
  if (dot === -1) return false;
  return STORE_EXTENSIONS.has(lower.slice(dot));
}

/**
 * Builds a ZIP archive via `fflate` streaming Zip.
 *
 * @param {Array<{ name: string, data: Uint8Array | ArrayBuffer | string, level?: number }>} entries
 * @param {Object} [options]
 * @param {number} [options.maxInputBytes=MAX_ZIP_INPUT_BYTES]
 * @param {(percent: number) => void} [options.onProgress]
 * @returns {Promise<Uint8Array>}
 */
export async function buildStreamingZipBytes(entries, options = {}) {
  const { maxInputBytes = MAX_ZIP_INPUT_BYTES, onProgress } = options;

  let totalInputBytes = 0;
  const normalized = entries.map((entry) => {
    let bytes;
    if (typeof entry.data === 'string') {
      bytes = utf8Encoder.encode(entry.data);
    } else if (entry.data instanceof Uint8Array) {
      bytes = entry.data;
    } else if (entry.data instanceof ArrayBuffer) {
      bytes = new Uint8Array(entry.data);
    } else {
      throw AppError.validation('Unsupported ZIP entry payload type.', 'ERR_ZIP_UNSUPPORTED_PAYLOAD');
    }

    totalInputBytes += bytes.byteLength;
    if (totalInputBytes > maxInputBytes) {
      throw AppError.validation(
        'The selected files exceed the 100 MB combined packaging limit. Please reduce your selection or process fewer files at a time.',
        'ERR_ZIP_BUDGET_EXCEEDED'
      );
    }

    const useStore = entry.level === 0 || (entry.level === undefined && shouldStoreUncompressed(entry.name));
    return { name: entry.name, bytes, useStore };
  });

  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalOut = 0;

    const zip = new Zip((err, data, final) => {
      if (err) {
        reject(err);
        return;
      }
      if (data && data.byteLength > 0) {
        chunks.push(data);
        totalOut += data.byteLength;
      }
      if (final) {
        const result = new Uint8Array(totalOut);
        let offset = 0;
        for (const chunk of chunks) {
          result.set(chunk, offset);
          offset += chunk.byteLength;
        }
        resolve(result);
      }
    });

    for (let i = 0; i < normalized.length; i++) {
      const { name, bytes, useStore } = normalized[i];
      const stream = useStore ? new ZipPassThrough(name) : new ZipDeflate(name, { level: 6 });
      zip.add(stream);
      stream.push(bytes, true);
      if (typeof onProgress === 'function') {
        onProgress(Math.round(((i + 1) / normalized.length) * 100));
      }
    }

    zip.end();
  });
}

/**
 * Convenience wrapper returning a `Blob` for streaming ZIP output.
 */
export async function buildStreamingZipBlob(entries, options = {}) {
  const bytes = await buildStreamingZipBytes(entries, options);
  return new Blob([bytes], { type: 'application/zip' });
}
