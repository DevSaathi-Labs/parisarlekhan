/**
 * @fileoverview Central operational limits and format definitions for ParisarLekhan.
 *
 * NOTE ON LIMITS:
 * These limits represent initial, defensive baselines to prevent tab crashes and excessive
 * memory consumption in typical browser runtimes. They are starting guidelines, not universal
 * hardware guarantees, and must be fine-tuned through multi-device testing (especially on lower-end mobile devices).
 */

export const MAX_ZIP_INPUT_BYTES = 100 * 1024 * 1024;

export const ASSIGNMENT_LIMITS = Object.freeze({
  /** Maximum size for a single Smart Assignment file: 250 MB (decimal) */
  MAX_FILE_SIZE_BYTES: 250 * 1_000_000,
  /** Maximum combined Smart Assignment batch size: 500 MB (decimal) */
  MAX_TOTAL_SIZE_BYTES: 500 * 1_000_000,
  /** Maximum number of files in a Smart Assignment session */
  MAX_FILE_COUNT: 20,
  /** Decimal megabyte divisor (1 MB = 1,000,000 bytes) */
  BYTES_PER_MB: 1_000_000,
});

export const LIMITS = Object.freeze({
  /** Maximum size for a single file: 150 MB */
  MAX_FILE_SIZE_BYTES: 150 * 1024 * 1024,
  /** Maximum combined input per batch operation: 300 MB */
  MAX_TOTAL_BATCH_BYTES: 300 * 1024 * 1024,
  /** Maximum cumulative uncompressed input bytes permitted across a single JSZip archive */
  MAX_ZIP_INPUT_BYTES,
  /** Maximum pages per PDF document */
  MAX_PAGE_COUNT: 500,
  /** Maximum heavy processing jobs running concurrently in the browser tab */
  MAX_CONCURRENT_JOBS: 1,
  /** Maximum files permitted for a merge operation */
  MAX_MERGE_FILE_COUNT: 25,
});

/**
 * Supported MIME types, extensions, and binary magic bytes.
 */
export const SUPPORTED_FORMATS = Object.freeze({
  PDF: {
    mimeType: 'application/pdf',
    extension: '.pdf',
    magicBytes: [0x25, 0x50, 0x44, 0x46], // '%PDF'
  },
  IMAGES: {
    JPEG: {
      mimeType: 'image/jpeg',
      extensions: ['.jpg', '.jpeg'],
      magicBytes: [0xFF, 0xD8, 0xFF],
    },
    PNG: {
      mimeType: 'image/png',
      extensions: ['.png'],
      magicBytes: [0x89, 0x50, 0x4E, 0x47],
    },
    WEBP: {
      mimeType: 'image/webp',
      extensions: ['.webp'],
      magicBytes: [0x52, 0x49, 0x46, 0x46], // 'RIFF' header
    },
  },
});
