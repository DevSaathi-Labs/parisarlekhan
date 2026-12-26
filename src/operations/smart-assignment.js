/**
 * @fileoverview Pure browser-side Smart Assignment Integration Adapter.
 * Integrates existing ParisarLekhan operations (file validation, image-to-PDF conversion,
 * page rotation, overlays/headers, and PDF compilation) into a unified student workflow.
 *
 * SAFETY INVARIANTS:
 * - Does not create a second PDF engine; reuses pdf-lib and existing operations.
 * - Does not upload any document or file data to any server.
 * - Does not persist source files or document pages in localStorage.
 * - Preserves source file objects immutably.
 */

import { ASSIGNMENT_LIMITS } from '@/config/limits.js';
import { retryImport } from '@/utils/chunk-error.js';
import { validateInputFile } from '@/utils/file-validator.js';
import { AppError } from '@/utils/error-model.js';
import { logger } from '@/utils/logger.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import { addPageNumbers, addTextOverlay } from '@/operations/overlays.js';
import { MAX_IMAGE_DIMENSION, processImageForPdf } from '@/operations/images-to-pdf.js';
import { resizePdfPages } from '@/operations/resize.js';
import { measureAsync, perfStart, perfEnd } from '@/utils/perf.js';
import { getPdfLibPool, hasWorkerSupport } from '@/workers/pool-registry.js';

function isCancellationError(err, signal) {
  return Boolean(
    signal?.aborted ||
    err?.category === 'CANCELLATION' ||
    err?.diagnosticCode === 'ERR_CANCELLED'
  );
}

function assertNotCancelled(signal) {
  if (signal?.aborted) {
    throw AppError.cancellation('Processing was cancelled.');
  }
}

function toOwnedArrayBuffer(uint8) {
  if (uint8.byteOffset === 0 && uint8.byteLength === uint8.buffer.byteLength) {
    return uint8.buffer;
  }
  return uint8.buffer.slice(uint8.byteOffset, uint8.byteOffset + uint8.byteLength);
}

export { ASSIGNMENT_LIMITS };

export const SUPPORTED_ASSIGNMENT_EXTENSIONS = Object.freeze([
  '.pdf',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
]);

/**
 * Formats a byte count using decimal megabytes (1 MB = 1,000,000 bytes).
 *
 * @param {number} bytes
 * @returns {string}
 */
export function formatDecimalMb(bytes) {
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / ASSIGNMENT_LIMITS.BYTES_PER_MB;
  if (mb < 0.1) return '< 0.1 MB';
  return `${Number(mb.toFixed(1))} MB`;
}

/**
 * Computes current Smart Assignment upload counts and remaining decimal-MB capacity.
 *
 * @param {Array<{ size: number }>} items
 */
export function calculateAssignmentCapacity(items = []) {
  const fileCount = items.length;
  const totalBytes = items.reduce((sum, item) => sum + (item?.size || 0), 0);
  const remainingFiles = Math.max(0, ASSIGNMENT_LIMITS.MAX_FILE_COUNT - fileCount);
  const remainingBytes = Math.max(0, ASSIGNMENT_LIMITS.MAX_TOTAL_SIZE_BYTES - totalBytes);
  return {
    fileCount,
    totalBytes,
    remainingFiles,
    remainingBytes,
  };
}

function mapAssignmentImportError(errorMsg, fileSize = 100) {
  const lower = (errorMsg || '').toLowerCase();
  if (lower.includes('empty') || fileSize === 0) {
    return 'This file is empty (0 bytes). Please select a file containing document pages.';
  }
  if (lower.includes('exceeds')) {
    const maxMb = Math.round(ASSIGNMENT_LIMITS.MAX_FILE_SIZE_BYTES / ASSIGNMENT_LIMITS.BYTES_PER_MB);
    return `This file is too large (maximum ${maxMb} MB per file). Please select a smaller file or split it.`;
  }
  if (lower.includes('password') || lower.includes('encrypted')) {
    return 'This PDF is password-protected. Please remove the password before adding it.';
  }
  if (lower.includes('corrupt') || lower.includes('signature')) {
    return 'This file could not be read or appears damaged. Please re-export or re-photograph the page.';
  }
  if (lower.includes('mime')) {
    return 'This file type does not match its extension. Please select a valid PDF, JPG, PNG, or WebP file.';
  }
  return "This file doesn't appear to be a supported PDF or image. Try another file.";
}

/**
 * Validates a candidate file for Smart Assignment intake.
 * Supports PDF documents and standard photo formats (JPG, PNG, WebP).
 *
 * @param {File} file
 * @returns {Promise<{ isValid: boolean, error: string | null, type: 'pdf' | 'image' | null }>}
 */
export async function validateAssignmentFile(file) {
  const result = await validateInputFile(file, SUPPORTED_ASSIGNMENT_EXTENSIONS, {
    maxFileSizeBytes: ASSIGNMENT_LIMITS.MAX_FILE_SIZE_BYTES,
    bytesPerMb: ASSIGNMENT_LIMITS.BYTES_PER_MB,
  });
  if (!result.isValid) {
    return {
      isValid: false,
      error: result.error,
      type: null,
    };
  }

  const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
  const type = ext === '.pdf' ? 'pdf' : 'image';

  return {
    isValid: true,
    error: null,
    type,
  };
}

/**
 * Single source of truth for Smart Assignment batch validation across file picker,
 * drag-and-drop, per-file replace, and Step 3 "Add more files".
 */
export async function validateAndBuildAssignmentFiles(fileList, existingItems = [], options = {}) {
  const { excludeItemId = null } = options;
  const baselineItems = excludeItemId
    ? existingItems.filter((item) => item.id !== excludeItemId)
    : existingItems;

  const rejections = [];
  const validItems = [];
  const incomingArray = Array.from(fileList || []);

  const existingKeys = new Set(
    baselineItems.map((item) => `${item.file.name}-${item.file.size}-${item.file.lastModified}`),
  );
  let currentTotalBytes = baselineItems.reduce((sum, item) => sum + item.size, 0);
  const maxBatchMb = Math.round(
    ASSIGNMENT_LIMITS.MAX_TOTAL_SIZE_BYTES / ASSIGNMENT_LIMITS.BYTES_PER_MB,
  );

  for (const file of incomingArray) {
    if (baselineItems.length + validItems.length >= ASSIGNMENT_LIMITS.MAX_FILE_COUNT) {
      rejections.push({
        name: file.name,
        reason: `File count limit reached (${ASSIGNMENT_LIMITS.MAX_FILE_COUNT} files maximum). Remove a file to add another.`,
      });
      continue;
    }

    const fileKey = `${file.name}-${file.size}-${file.lastModified}`;
    if (existingKeys.has(fileKey)) {
      rejections.push({
        name: file.name,
        reason: 'Duplicate file: this exact document or image is already added.',
      });
      continue;
    }

    const validation = await validateAssignmentFile(file);
    if (!validation.isValid) {
      rejections.push({
        name: file.name,
        reason: mapAssignmentImportError(validation.error, file.size),
      });
      continue;
    }

    if (currentTotalBytes + file.size > ASSIGNMENT_LIMITS.MAX_TOTAL_SIZE_BYTES) {
      rejections.push({
        name: file.name,
        reason: `Adding this file exceeds the ${maxBatchMb} MB combined limit. Remove a file or choose a smaller one.`,
      });
      continue;
    }

    existingKeys.add(fileKey);
    currentTotalBytes += file.size;
    validItems.push(createAssignmentSourceItem(file, validation.type));
  }

  return { validItems, rejections };
}

/**
 * Creates an in-memory session item from an accepted file.
 * Assigns a unique session ID and captures source file reference.
 *
 * @param {File} file - Validated PDF or Image File.
 * @param {'pdf' | 'image'} type
 * @returns {{ id: string, file: File, type: 'pdf' | 'image', name: string, size: number }}
 */
export function createAssignmentSourceItem(file, type) {
  const id = `item_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  return {
    id,
    file,
    type,
    name: file.name,
    size: file.size,
  };
}

/**
 * Represents a single page in the student's unified assignment manifest.
 * @typedef {Object} AssignmentPageDescriptor
 * @property {string} id - Unique page identifier.
 * @property {string} sourceItemId - ID of the originating source item.
 * @property {File} sourceFile - Original immutable File reference.
 * @property {'pdf' | 'image'} sourceType - 'pdf' or 'image'.
 * @property {number} sourcePageIndex - 1-based index within the source file (1 for images).
 * @property {number} rotationAngle - Incremental rotation angle (0, 90, 180, 270).
 * @property {boolean} isExcluded - Whether the page is excluded from final compilation.
 */

/**
 * Builds or extends a flat array of AssignmentPageDescriptor objects from source items.
 * Preserves existing page order and user customizations (rotations, exclusions, adjustments)
 * when new files are added.
 *
 * @param {Array<{ id: string, file: File, type: 'pdf' | 'image', name: string, size: number }>} sourceItems
 * @param {AssignmentPageDescriptor[]} [existingPages=[]]
 * @param {Function} [pdfPageCountGetter] - Optional function (file) => Promise<number> for testing.
 * @returns {Promise<AssignmentPageDescriptor[]>}
 */
export async function buildAssignmentManifest(sourceItems, existingPages = [], pdfPageCountGetter = null) {
  const existingByItem = new Map();
  for (const p of existingPages) {
    if (!existingByItem.has(p.sourceItemId)) {
      existingByItem.set(p.sourceItemId, []);
    }
    existingByItem.get(p.sourceItemId).push(p);
  }

  const manifest = [];
  const currentItemIds = new Set(sourceItems.map((item) => item.id));

  // 1. Retain already sequenced pages for items still present in the session
  for (const page of existingPages) {
    if (currentItemIds.has(page.sourceItemId)) {
      manifest.push(page);
    }
  }

  // 2. Discover and append pages for newly added items
  for (const item of sourceItems) {
    if (existingByItem.has(item.id)) {
      continue; // Already incorporated
    }

    if (item.type === 'image') {
      manifest.push({
        id: `page_${item.id}_1_${Math.random().toString(36).slice(2, 7)}`,
        sourceItemId: item.id,
        sourceFile: item.file,
        sourceType: 'image',
        sourcePageIndex: 1,
        rotationAngle: 0,
        isExcluded: false,
        imageAdjustments: {
          brightness: 100, // percentage 50 - 150
          contrast: 100,   // percentage 50 - 150
          cropPercent: { top: 0, bottom: 0, left: 0, right: 0 },
        },
      });
    } else if (item.type === 'pdf') {
      let pageCount = 1;
      if (typeof pdfPageCountGetter === 'function') {
        pageCount = await pdfPageCountGetter(item.file);
      } else {
        try {
          const { PDFDocument } = await retryImport(() => import('pdf-lib'), 3);
          const buffer = await item.file.arrayBuffer();
          const doc = await PDFDocument.load(buffer, { ignoreEncryption: false, updateMetadata: false });
          pageCount = doc.getPageCount();
        } catch {
          pageCount = 1; // Fallback to 1 if inspection fails
        }
      }

      for (let p = 1; p <= pageCount; p++) {
        manifest.push({
          id: `page_${item.id}_${p}_${Math.random().toString(36).slice(2, 7)}`,
          sourceItemId: item.id,
          sourceFile: item.file,
          sourceType: 'pdf',
          sourcePageIndex: p,
          rotationAngle: 0,
          isExcluded: false,
        });
      }
    }
  }

  return manifest;
}

/**
 * Reorders a page within the manifest list.
 *
 * @param {AssignmentPageDescriptor[]} pages
 * @param {number} fromIndex
 * @param {number} toIndex
 * @returns {AssignmentPageDescriptor[]}
 */
export function reorderManifestPage(pages, fromIndex, toIndex) {
  if (
    fromIndex < 0 ||
    fromIndex >= pages.length ||
    toIndex < 0 ||
    toIndex >= pages.length ||
    fromIndex === toIndex
  ) {
    return pages;
  }

  const updated = [...pages];
  const [moved] = updated.splice(fromIndex, 1);
  updated.splice(toIndex, 0, moved);
  return updated;
}

/**
 * Rotates an individual page descriptor by 90 degrees clockwise or counter-clockwise.
 *
 * @param {AssignmentPageDescriptor[]} pages
 * @param {string} pageId
 * @param {'cw' | 'ccw'} [direction='cw']
 * @returns {AssignmentPageDescriptor[]}
 */
export function rotateManifestPage(pages, pageId, direction = 'cw') {
  const delta = direction === 'cw' ? 90 : 270;
  return pages.map((p) => {
    if (p.id !== pageId) return p;
    const newAngle = (p.rotationAngle + delta) % 360;
    return { ...p, rotationAngle: newAngle };
  });
}

/**
 * Toggles or sets exclusion status for a page.
 *
 * @param {AssignmentPageDescriptor[]} pages
 * @param {string} pageId
 * @param {boolean} [isExcluded]
 * @returns {AssignmentPageDescriptor[]}
 */
export function toggleExcludeManifestPage(pages, pageId, isExcluded) {
  return pages.map((p) => {
    if (p.id !== pageId) return p;
    const nextVal = typeof isExcluded === 'boolean' ? isExcluded : !p.isExcluded;
    return { ...p, isExcluded: nextVal };
  });
}

/**
 * Updates basic image preparation settings (brightness, contrast, crop) for an image page.
 *
 * @param {AssignmentPageDescriptor[]} pages
 * @param {string} pageId
 * @param {Object} adjustments
 * @returns {AssignmentPageDescriptor[]}
 */
export function updatePageImageAdjustments(pages, pageId, adjustments) {
  return pages.map((p) => {
    if (p.id !== pageId || p.sourceType !== 'image') return p;
    return {
      ...p,
      imageAdjustments: {
        ...p.imageAdjustments,
        ...adjustments,
      },
    };
  });
}

/**
 * Resets image adjustments for a page to original defaults.
 *
 * @param {AssignmentPageDescriptor[]} pages
 * @param {string} pageId
 * @returns {AssignmentPageDescriptor[]}
 */
export function resetPageImageAdjustments(pages, pageId) {
  return pages.map((p) => {
    if (p.id !== pageId || p.sourceType !== 'image') return p;
    return {
      ...p,
      rotationAngle: 0,
      imageAdjustments: {
        brightness: 100,
        contrast: 100,
        cropPercent: { top: 0, bottom: 0, left: 0, right: 0 },
      },
    };
  });
}

/**
 * Normalizes an image file with applied student adjustments (crop, brightness, contrast)
 * using HTML5 Canvas without mutating the original File object.
 *
 * @param {File} file
 * @param {Object} [adjustments]
 * @returns {Promise<{ width: number, height: number, pngBytes: Uint8Array }>}
 */
export async function processAdjustedImageForPdf(file, adjustments = {}) {
  const {
    brightness = 100,
    contrast = 100,
    cropPercent = { top: 0, bottom: 0, left: 0, right: 0 },
  } = adjustments;

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement('canvas');
      try {
        const origW = img.naturalWidth || img.width;
        const origH = img.naturalHeight || img.height;

        if (origW > 12000 || origH > 12000 || origW * origH > 50_000_000) {
          canvas.width = 0;
          canvas.height = 0;
          return reject(
            AppError.validation(
              `"${file.name}" has excessively large pixel dimensions (${origW}x${origH}). Please resize the image before adding it.`
            )
          );
        }

        // Calculate cropped coordinates
        const cropL = (cropPercent.left || 0) / 100;
        const cropR = (cropPercent.right || 0) / 100;
        const cropT = (cropPercent.top || 0) / 100;
        const cropB = (cropPercent.bottom || 0) / 100;

        const sx = origW * cropL;
        const sy = origH * cropT;
        const sWidth = Math.max(1, origW * (1 - cropL - cropR));
        const sHeight = Math.max(1, origH * (1 - cropT - cropB));

        const downscale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(sWidth, sHeight));
        const targetW = Math.max(1, Math.round(sWidth * downscale));
        const targetH = Math.max(1, Math.round(sHeight * downscale));

        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          canvas.width = 0;
          canvas.height = 0;
          return reject(new Error('Could not acquire 2D canvas context to process image.'));
        }

        // Apply white background
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);

        // Apply brightness & contrast filters
        if (brightness !== 100 || contrast !== 100) {
          ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
        }

        // Draw cropped section (downscaled if exceeding MAX_IMAGE_DIMENSION)
        ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, targetW, targetH);

        canvas.toBlob(
          (blob) => {
            canvas.width = 0;
            canvas.height = 0;

            if (!blob) {
              return reject(new Error('Failed to encode adjusted image canvas.'));
            }

            blob
              .arrayBuffer()
              .then((arrayBuffer) => {
                resolve({
                  width: targetW,
                  height: targetH,
                  pngBytes: new Uint8Array(arrayBuffer),
                });
              })
              .catch(reject);
          },
          'image/png',
          1.0
        );
      } catch (err) {
        canvas.width = 0;
        canvas.height = 0;
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Failed to decode image "${file.name}".`));
    };

    img.src = objectUrl;
  });
}

/**
 * Compiles a series of heterogeneous pages (PDF pages and image pages) into a single,
 * clean, submission-ready PDF document.
 *
 * Execution Stages:
 * 1. Validates non-empty active pages array.
 * 2. Converts image-origin pages via processAdjustedImageForPdf while preserving aspect ratio.
 * 3. Copies vector PDF pages directly without destructive rasterization.
 * 4. Applies individual rotations (+90, 180, 270).
 * 5. Optionally standardizes PDF pages to requested target page size (A4/Letter) via resizePdfPages.
 * 6. Applies student identity overlay metadata header.
 * 7. Applies dynamic page numbers (Page X of Y).
 * 8. Returns clean final PDF Blob and metadata metrics.
 *
 * @param {AssignmentPageDescriptor[]} pages - Active ordered manifest of pages.
 * @param {Object} [options]
 * @param {Object} [options.studentDetails]
 * @param {boolean} [options.includePageNumbers=true]
 * @param {'A4' | 'Letter'} [options.pageSize='A4']
 * @param {boolean} [options.standardizePdfPages=false] - Whether to resize existing PDF pages to target size.
 * @param {Function} [options.onStageChange] - Progress callback with real stage names.
 * @param {Function} [options.imageProcessor=processImageForPdf] - Injectable for test isolation.
 * @returns {Promise<{ blob: Blob, pageCount: number, sizeBytes: number }>}
 */
export async function compileAssignment(pages, options = {}) {
  const {
    studentDetails = {},
    includePageNumbers = true,
    pageSize = 'A4',
    standardizePdfPages = false,
    onStageChange,
    signal,
    imageProcessor = processImageForPdf,
  } = options;

  if (!Array.isArray(pages)) {
    throw AppError.validation('A valid pages array is required to compile an assignment.');
  }

  const activePages = pages.filter((p) => !p.isExcluded);
  if (activePages.length === 0) {
    throw AppError.validation('At least one page is required to generate the assignment PDF.');
  }

  const reportStage = (stageName) => {
    if (typeof onStageChange === 'function') {
      try {
        onStageChange(stageName);
      } catch {
        // Callback safety
      }
    }
  };

  concurrencyGuard.acquire('smart-assignment-export');

  try {
    assertNotCancelled(signal);
    reportStage('Initializing document compiler');
    logger.debug('smart-assignment', 'Compiling assignment', {
      pageCount: activePages.length,
      pageSize,
    });

    const useCustomImageProcessor =
      typeof imageProcessor === 'function' && imageProcessor !== processImageForPdf;
    const workerPool = !useCustomImageProcessor && hasWorkerSupport() ? getPdfLibPool() : null;

    let intermediateBuffer;
    const compileToken = perfStart('smart-assignment', 'process');

    if (workerPool) {
      const pdfIndexMap = new Map();
      const pdfBuffers = [];
      const pdfNames = [];
      const pageDescriptors = [];
      const transfer = [];

      for (let i = 0; i < activePages.length; i++) {
        assertNotCancelled(signal);
        const pageDesc = activePages[i];
        const { sourceFile, sourceType, sourcePageIndex, rotationAngle = 0 } = pageDesc;

        if (sourceType === 'image') {
          reportStage(`Processing page ${i + 1} of ${activePages.length} (image)`);
          let imgData;
          try {
            imgData = await processAdjustedImageForPdf(sourceFile, pageDesc.imageAdjustments);
          } catch (err) {
            if (err instanceof AppError) throw err;
            throw AppError.processing(
              `Failed to process image page "${sourceFile.name}".`,
              'ERR_IMAGE_PROCESS',
              err
            );
          }
          const imgBuf = toOwnedArrayBuffer(imgData.pngBytes);
          transfer.push(imgBuf);
          pageDescriptors.push({
            sourceType: 'image',
            width: imgData.width,
            height: imgData.height,
            pngBytes: imgBuf,
            rotationAngle,
          });
        } else if (sourceType === 'pdf') {
          let pdfIdx = pdfIndexMap.get(sourceFile);
          if (pdfIdx === undefined) {
            pdfIdx = pdfBuffers.length;
            pdfIndexMap.set(sourceFile, pdfIdx);
            const buf = await measureAsync(
              'smart-assignment',
              'file_read',
              () => sourceFile.arrayBuffer(),
              { sizeBytes: sourceFile.size }
            );
            pdfBuffers.push(buf);
            pdfNames.push(sourceFile.name || 'document.pdf');
            transfer.push(buf);
          }
          pageDescriptors.push({
            sourceType: 'pdf',
            pdfIdx,
            sourcePageIndex,
            rotationAngle,
          });
        } else {
          throw AppError.unsupported(`Unsupported source type "${sourceType}".`);
        }
      }

      assertNotCancelled(signal);
      const workerResult = await measureAsync('smart-assignment', 'save', () =>
        workerPool.run(
          'assemble-assignment',
          { pdfBuffers, pdfNames, pageDescriptors, pageSize },
          {
            transfer,
            signal,
            onProgress: (_percent, detail) => {
              if (detail) reportStage(detail);
            },
          }
        )
      );
      pdfBuffers.length = 0;
      transfer.length = 0;
      intermediateBuffer = workerResult.buffer;
      perfEnd(compileToken, { pageCount: activePages.length });
    } else {
      const { PDFDocument, PageSizes, degrees } = await retryImport(() => import('pdf-lib'), 3);
      let outputDoc;
      try {
        outputDoc = await PDFDocument.create();
      } catch (err) {
        throw AppError.processing('Failed to initialize output document.', 'ERR_INIT_DOC', err);
      }

      // Bound loaded source PDFDocument cache (max 2 open PDFs) to avoid holding 500 MB in RAM simultaneously
      const pdfDocCache = new Map();

      try {
        for (let i = 0; i < activePages.length; i++) {
          assertNotCancelled(signal);

          const pageDesc = activePages[i];
          const { sourceFile, sourceType, sourcePageIndex, rotationAngle = 0 } = pageDesc;

          reportStage(`Processing page ${i + 1} of ${activePages.length} (${sourceType})`);

          if (sourceType === 'image') {
            // 1. Convert image to standardized page with adjustments applied
            let imgData;
            try {
              if (useCustomImageProcessor) {
                imgData = await imageProcessor(sourceFile, pageDesc.imageAdjustments);
              } else {
                imgData = await processAdjustedImageForPdf(sourceFile, pageDesc.imageAdjustments);
              }
            } catch (err) {
              if (err instanceof AppError) throw err;
              throw AppError.processing(
                `Failed to process image page "${sourceFile.name}".`,
                'ERR_IMAGE_PROCESS',
                err
              );
            }

            const dimensions = pageSize === 'Letter' ? PageSizes.Letter : PageSizes.A4;
            const targetW = dimensions[0];
            const targetH = dimensions[1];

            const page = outputDoc.addPage([targetW, targetH]);

            // Embed image bytes (PNG)
            const embeddedImg = await outputDoc.embedPng(imgData.pngBytes);

            // Fit within page while maintaining aspect ratio and margins
            const margin = 20;
            const availW = targetW - margin * 2;
            const availH = targetH - margin * 2;

            const scale = Math.min(availW / imgData.width, availH / imgData.height);
            const drawW = imgData.width * scale;
            const drawH = imgData.height * scale;

            const x = margin + (availW - drawW) / 2;
            const y = margin + (availH - drawH) / 2;

            page.drawImage(embeddedImg, { x, y, width: drawW, height: drawH });

            if (rotationAngle !== 0) {
              page.setRotation(degrees(rotationAngle));
            }
          } else if (sourceType === 'pdf') {
            // 2. Extract page from PDF source
            let sourcePdfDoc = pdfDocCache.get(sourceFile);
            if (!sourcePdfDoc) {
              if (pdfDocCache.size >= 2) {
                const oldestKey = pdfDocCache.keys().next().value;
                pdfDocCache.delete(oldestKey);
              }
              const buffer = await measureAsync('smart-assignment', 'file_read', () => sourceFile.arrayBuffer(), { sizeBytes: sourceFile.size });
              try {
                sourcePdfDoc = await measureAsync('smart-assignment', 'parse', () => PDFDocument.load(buffer, { ignoreEncryption: false, updateMetadata: false }));
              } catch (err) {
                const msg = (err && err.message) || '';
                if (msg.includes('encrypt') || msg.includes('password')) {
                  throw AppError.unsupported(`"${sourceFile.name}" is password-protected and cannot be compiled.`);
                }
                throw AppError.processing(`"${sourceFile.name}" is corrupted.`, 'ERR_LOAD_PDF', err);
              }
              pdfDocCache.set(sourceFile, sourcePdfDoc);
            }

            const zeroIndex = sourcePageIndex - 1;
            if (zeroIndex < 0 || zeroIndex >= sourcePdfDoc.getPageCount()) {
              throw AppError.validation(
                `Invalid page index ${sourcePageIndex} for source file "${sourceFile.name}".`
              );
            }

            const [copiedPage] = await outputDoc.copyPages(sourcePdfDoc, [zeroIndex]);

            if (rotationAngle !== 0) {
              const existingAngle = copiedPage.getRotation().angle || 0;
              copiedPage.setRotation(degrees((existingAngle + rotationAngle) % 360));
            }

            outputDoc.addPage(copiedPage);
          } else {
            throw AppError.unsupported(`Unsupported source type "${sourceType}".`);
          }

          // Yield to keep the UI responsive during large multi-page compilations
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
      } finally {
        pdfDocCache.clear();
      }
      perfEnd(compileToken, { pageCount: activePages.length });

      reportStage('Saving assembled PDF stream');
      intermediateBuffer = await measureAsync('smart-assignment', 'save', () =>
        outputDoc.save({ useObjectStreams: true, addDefaultPage: false })
      );
    }

    assertNotCancelled(signal);

    // Prepare optional student header metadata
    const { studentName, studentId, courseName, assignmentTitle } = studentDetails;
    const headerParts = [];
    if (studentName) headerParts.push(`Student: ${studentName.trim()}`);
    if (studentId) headerParts.push(`ID: ${studentId.trim()}`);
    if (courseName) headerParts.push(`Course: ${courseName.trim()}`);
    if (assignmentTitle) headerParts.push(`Title: ${assignmentTitle.trim()}`);

    const hasPostProcessing = standardizePdfPages || headerParts.length > 0 || includePageNumbers;
    let currentBlob = new Blob([intermediateBuffer], { type: 'application/pdf' });
    intermediateBuffer = null;

    if (hasPostProcessing) {
      let currentFile = new File([currentBlob], 'compiled_assignment.pdf', {
        type: 'application/pdf',
      });

      // Optionally standardize PDF pages to target size if requested
      if (standardizePdfPages) {
        assertNotCancelled(signal);
        reportStage(`Standardizing pages to ${pageSize}`);
        try {
          const resizeRes = await resizePdfPages(currentFile, {
            targetPreset: pageSize === 'Letter' ? 'Letter' : 'A4',
            mode: 'contain',
            signal,
          });
          currentBlob = resizeRes.blob;
          currentFile = new File([currentBlob], 'resized.pdf', {
            type: 'application/pdf',
          });
        } catch (err) {
          if (isCancellationError(err, signal)) {
            throw err instanceof AppError ? err : AppError.cancellation('Processing was cancelled.');
          }
          // Graceful fallback to assembled pages for non-cancellation edge cases
        }
      }

      if (headerParts.length > 0) {
        assertNotCancelled(signal);
        reportStage('Applying student identity header');
        const headerString = headerParts.join('  |  ');
        try {
          const stampedResult = await addTextOverlay(currentFile, {
            text: headerString,
            fontSize: 9,
            colorHex: '#334155',
            xPercent: 50,
            yPercent: 97, // Top center margin
            signal,
          });
          currentBlob = stampedResult.blob;
          currentFile = new File([currentBlob], 'stamped.pdf', {
            type: 'application/pdf',
          });
        } catch (err) {
          if (isCancellationError(err, signal)) {
            throw err instanceof AppError ? err : AppError.cancellation('Processing was cancelled.');
          }
          // Graceful fallback: maintain intermediate if header stamping encounters edge styling issues
        }
      }

      // Apply dynamic page numbering if requested
      if (includePageNumbers) {
        assertNotCancelled(signal);
        reportStage('Applying page numbering overlay');
        try {
          const pagedResult = await addPageNumbers(currentFile, {
            format: 'page-x-of-y',
            position: 'bottom-center',
            fontSize: 10,
            colorHex: '#475569',
            bottomMargin: 20,
            signal,
          });
          currentBlob = pagedResult.blob;
        } catch (err) {
          if (isCancellationError(err, signal)) {
            throw err instanceof AppError ? err : AppError.cancellation('Processing was cancelled.');
          }
          // Graceful fallback
        }
      }
    }

    assertNotCancelled(signal);
    reportStage('Finalizing output PDF');
    if (!currentBlob || currentBlob.size === 0) {
      throw AppError.processing('Generated assignment PDF was empty.', 'ERR_EMPTY_OUTPUT');
    }

    return {
      blob: currentBlob,
      pageCount: activePages.length,
      sizeBytes: currentBlob.size,
    };
  } finally {
    concurrencyGuard.release('smart-assignment-export');
  }
}
