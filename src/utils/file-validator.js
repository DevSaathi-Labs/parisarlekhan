/**
 * @fileoverview Robust multi-layer validation for user-supplied files.
 * Treat every file as untrusted. Never rely solely on file extension or MIME type.
 */

import { LIMITS, SUPPORTED_FORMATS } from '@/config/limits.js';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';
import { measureAsync } from '@/utils/perf.js';

/**
 * Validates a single file before it is queued or processed.
 *
 * Checks:
 * 1. File instance and non-emptiness (0-byte rejection).
 * 2. Extension check against accepted types.
 * 3. File size limit check.
 * 4. Binary magic bytes header check (%PDF- or image headers).
 *
 * @param {File} file - User-selected file.
 * @param {string[]} [acceptedExtensions=['.pdf']] - Permitted extensions.
 * @param {{ maxFileSizeBytes?: number, bytesPerMb?: number }} [options]
 * @returns {Promise<{ isValid: boolean, error: string | null, code?: string }>}
 */
export async function validateInputFile(file, acceptedExtensions = ['.pdf'], options = {}) {
  const {
    maxFileSizeBytes = LIMITS.MAX_FILE_SIZE_BYTES,
    bytesPerMb = 1024 * 1024,
  } = options;
  if (!file || !(file instanceof File)) {
    return {
      isValid: false,
      error: 'Please select a valid file.',
      code: 'ERR_INVALID_FILE_OBJECT',
    };
  }

  // 1. Zero-byte file check
  if (file.size === 0) {
    logger.warn('validator', 'Empty file rejected', { name: file.name });
    return {
      isValid: false,
      error: `"${file.name}" is empty (0 bytes). Please provide a valid file.`,
      code: 'ERR_EMPTY_FILE',
    };
  }

  // 2. File size boundary check
  if (file.size > maxFileSizeBytes) {
    const maxMb = Math.round(maxFileSizeBytes / bytesPerMb);
    logger.warn('validator', 'File exceeds max size limit', { size: file.size });
    return {
      isValid: false,
      error: `"${file.name}" exceeds the maximum allowed size of ${maxMb} MB.`,
      code: 'ERR_FILE_TOO_LARGE',
    };
  }

  // 3. Extension & MIME sanity check
  const fileName = file.name.toLowerCase();
  const matchedExt = acceptedExtensions.find((ext) => fileName.endsWith(ext.toLowerCase()));
  if (!matchedExt) {
    logger.warn('validator', 'Unsupported extension', { name: file.name });
    return {
      isValid: false,
      error: `"${file.name}" has an unsupported format. Supported formats: ${acceptedExtensions.join(', ')}`,
      code: 'ERR_UNSUPPORTED_EXTENSION',
    };
  }

  if (file.type && file.type !== 'application/octet-stream') {
    const mime = file.type.toLowerCase();
    const isPdfMimeOk = matchedExt !== '.pdf' || mime === 'application/pdf' || mime === 'application/x-pdf';
    const isImageMimeOk =
      !['.jpg', '.jpeg', '.png', '.webp'].includes(matchedExt) || mime.startsWith('image/');
    if (!isPdfMimeOk || !isImageMimeOk) {
      logger.warn('validator', 'MIME type mismatch', { name: file.name, type: file.type });
      return {
        isValid: false,
        error: `"${file.name}" reports an incompatible MIME type (${file.type}) for ${matchedExt}.`,
        code: 'ERR_MIME_MISMATCH',
      };
    }
  }

  // 4. Binary Header Magic Bytes inspection
  try {
    const headerBuffer = await measureAsync('file-validator', 'file_read', () => file.slice(0, 8).arrayBuffer(), { sizeBytes: file.size });
    const headerBytes = new Uint8Array(headerBuffer);

    if (matchedExt === '.pdf') {
      const pdfMagic = SUPPORTED_FORMATS.PDF.magicBytes; // 0x25, 0x50, 0x44, 0x46 (%PDF)
      const isPdf =
        headerBytes.length >= 4 &&
        headerBytes[0] === pdfMagic[0] &&
        headerBytes[1] === pdfMagic[1] &&
        headerBytes[2] === pdfMagic[2] &&
        headerBytes[3] === pdfMagic[3];

      if (!isPdf) {
        logger.warn('validator', 'Invalid PDF magic bytes signature');
        return {
          isValid: false,
          error: `"${file.name}" does not have a valid PDF header signature. The file may be corrupt or disguised.`,
          code: 'ERR_INVALID_SIGNATURE',
        };
      }
    } else if (['.jpg', '.jpeg'].includes(matchedExt)) {
      const isJpeg = headerBytes[0] === 0xFF && headerBytes[1] === 0xD8 && headerBytes[2] === 0xFF;
      if (!isJpeg) {
        return {
          isValid: false,
          error: `"${file.name}" is not a valid JPEG image file.`,
          code: 'ERR_INVALID_SIGNATURE',
        };
      }
    } else if (matchedExt === '.png') {
      const pngMagic = [0x89, 0x50, 0x4E, 0x47];
      const isPng =
        headerBytes[0] === pngMagic[0] &&
        headerBytes[1] === pngMagic[1] &&
        headerBytes[2] === pngMagic[2] &&
        headerBytes[3] === pngMagic[3];
      if (!isPng) {
        return {
          isValid: false,
          error: `"${file.name}" is not a valid PNG image file.`,
          code: 'ERR_INVALID_SIGNATURE',
        };
      }
    } else if (matchedExt === '.webp') {
      const isWebp =
        headerBytes[0] === 0x52 &&
        headerBytes[1] === 0x49 &&
        headerBytes[2] === 0x46 &&
        headerBytes[3] === 0x46; // 'RIFF'
      if (!isWebp) {
        return {
          isValid: false,
          error: `"${file.name}" is not a valid WebP image file.`,
          code: 'ERR_INVALID_SIGNATURE',
        };
      }
    }
  } catch (err) {
    logger.error('validator', 'ERR_HEADER_READ_FAILED', 'Could not read header buffer');
    const appErr = AppError.processing(
      'Could not read the file. Please check file permissions and try again.',
      'ERR_HEADER_READ_FAILED',
      err
    );
    return {
      isValid: false,
      error: appErr.userMessage,
      code: appErr.diagnosticCode,
    };
  }

  return {
    isValid: true,
    error: null,
  };
}

/**
 * Fast, non-blocking PDF precheck & page-count estimator.
 * Scans the PDF bytes for `/Type /Page`, `/Encrypt`, and `%%EOF` without full parsing.
 *
 * @param {File} file
 * @returns {Promise<{ estimatedPages: number, isEncrypted: boolean, hasEof: boolean }>}
 */
export async function estimatePdfPageCount(file) {
  if (!file) return { estimatedPages: 0, isEncrypted: false, hasEof: false };
  const sampleSize = Math.min(file.size, 2 * 1024 * 1024);
  const headBuf = await file.slice(0, sampleSize).arrayBuffer();
  const headText = new TextDecoder('latin1').decode(new Uint8Array(headBuf));

  let tailText = headText;
  if (file.size > sampleSize) {
    const tailBuf = await file.slice(Math.max(0, file.size - 64 * 1024)).arrayBuffer();
    tailText = new TextDecoder('latin1').decode(new Uint8Array(tailBuf));
  }

  const isEncrypted = /\/Encrypt\b/.test(headText) || /\/Encrypt\b/.test(tailText);
  const hasEof = /%%EOF/.test(tailText);
  const pageMatches = headText.match(/\/Type\s*\/Page\b(?!s)/g);
  const countMatches = [...headText.matchAll(/\/Type\s*\/Pages\b[\s\S]{0,120}?\/Count\s+(\d+)/g)]
    .map((m) => parseInt(m[1], 10))
    .filter((n) => !Number.isNaN(n));
  const maxCatalogCount = countMatches.length > 0 ? Math.max(...countMatches) : 0;
  const scannedPages = pageMatches
    ? Math.max(1, Math.round(pageMatches.length * (file.size / sampleSize)))
    : 1;
  const estimatedPages = Math.max(maxCatalogCount, scannedPages);

  return { estimatedPages, isEncrypted, hasEof };
}

/**
 * Validates a list of files for batch operations.
 * Enforces file count limits, combined byte size limits, and checks for duplicates.
 *
 * @param {File[]} currentFiles - Existing files in the queue.
 * @param {FileList | File[]} incomingFiles - Newly selected files.
 * @param {Object} options
 * @param {boolean} [options.allowMultiple=false]
 * @param {number} [options.maxFileCount=LIMITS.MAX_MERGE_FILE_COUNT]
 * @param {string[]} [options.acceptedExtensions=['.pdf']]
 * @returns {Promise<{ validFiles: File[], rejected: Array<{ name: string, reason: string }> }>}
 */
export async function validateBatchQueue(currentFiles, incomingFiles, options = {}) {
  const {
    allowMultiple = false,
    maxFileCount = LIMITS.MAX_MERGE_FILE_COUNT,
    acceptedExtensions = ['.pdf'],
  } = options;

  const validFiles = [];
  const rejected = [];

  const incomingArray = Array.from(incomingFiles);

  if (!allowMultiple && incomingArray.length > 1) {
    rejected.push({
      name: 'Selection',
      reason: 'This operation only supports a single document at a time.',
    });
    return { validFiles: [], rejected };
  }

  // Calculate current combined size
  let currentTotalBytes = currentFiles.reduce((acc, f) => acc + f.size, 0);

  // Existing names & signatures for duplicate detection
  const existingKeys = new Set(
    currentFiles.map((f) => `${f.name}-${f.size}-${f.lastModified}`)
  );

  for (const file of incomingArray) {
    // Check maximum file count limit
    if (currentFiles.length + validFiles.length >= (allowMultiple ? maxFileCount : 1)) {
      rejected.push({
        name: file.name,
        reason: `Exceeds the limit of ${allowMultiple ? maxFileCount : 1} file(s).`,
      });
      continue;
    }

    // Check duplicate file
    const fileKey = `${file.name}-${file.size}-${file.lastModified}`;
    if (existingKeys.has(fileKey)) {
      rejected.push({
        name: file.name,
        reason: 'Duplicate file: this exact document is already selected.',
      });
      continue;
    }

    // Single file validation (size, extension, header)
    const singleCheck = await validateInputFile(file, acceptedExtensions);
    if (!singleCheck.isValid) {
      rejected.push({
        name: file.name,
        reason: singleCheck.error || 'Validation failed.',
      });
      continue;
    }

    // Combined batch size limit
    if (currentTotalBytes + file.size > LIMITS.MAX_TOTAL_BATCH_BYTES) {
      const maxMb = Math.round(LIMITS.MAX_TOTAL_BATCH_BYTES / (1024 * 1024));
      rejected.push({
        name: file.name,
        reason: `Adding this file exceeds the total combined batch limit of ${maxMb} MB.`,
      });
      continue;
    }

    currentTotalBytes += file.size;
    existingKeys.add(fileKey);
    validFiles.push(file);
  }

  return { validFiles, rejected };
}

/**
 * Validates a PDF file specifically by parsing its structure with PDF.js.
 * Detects encrypted/password-protected PDFs, corrupt streams, and checks page limits.
 *
 * @param {ArrayBuffer} buffer - Binary PDF buffer.
 * @param {any} pdfjs - Configured PDF.js instance.
 * @returns {Promise<{ isValid: boolean, pageCount: number, error: string | null, isEncrypted?: boolean, code?: string, doc?: any }>}
 */
export async function inspectPdfStructure(buffer, pdfjs) {
  return measureAsync('pdf-inspector', 'parse', async () => {
    let loadingTask = null;
    try {
      loadingTask = pdfjs.getDocument({
        data: buffer,
        stopAtErrors: false,
      });

      // Handle password challenge gracefully
      loadingTask.onPassword = (callback) => {
        callback(new Error('PASSWORD_PROTECTED'));
      };

      const doc = await loadingTask.promise;
      const pageCount = doc.numPages;

      // Check page count limit
      if (pageCount > LIMITS.MAX_PAGE_COUNT) {
        await doc.destroy();
        return {
          isValid: false,
          pageCount,
          error: `Document has ${pageCount} pages, exceeding the platform limit of ${LIMITS.MAX_PAGE_COUNT} pages.`,
          code: 'ERR_PAGE_LIMIT_EXCEEDED',
        };
      }

      return {
        isValid: true,
        pageCount,
        error: null,
        doc,
      };
    } catch (err) {
      if (loadingTask) {
        try {
          await loadingTask.destroy();
        } catch {
          // Safe ignore
        }
      }

      const errMessage = (err && err.message) || '';
      if (
        errMessage.includes('PASSWORD_PROTECTED') ||
        (err && err.name === 'PasswordException')
      ) {
        logger.warn('validator', 'Encrypted/password-protected PDF detected');
        return {
          isValid: false,
          pageCount: 0,
          isEncrypted: true,
          error: 'This document is password-protected. Password-protected PDFs cannot be processed locally at this time.',
          code: 'ERR_PASSWORD_PROTECTED',
        };
      }

      logger.error('validator', 'ERR_PDF_PARSE_FAILED', errMessage);
      return {
        isValid: false,
        pageCount: 0,
        error: 'The PDF structure is damaged or corrupt and cannot be parsed.',
        code: 'ERR_CORRUPT_PDF',
      };
    }
  });
}
