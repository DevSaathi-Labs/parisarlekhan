/**
 * @fileoverview Memory guard for client-side PDF & document operations.
 * Estimates peak memory usage (`fileSize * factor`) against `navigator.deviceMemory`
 * and switches to low-memory mode (smaller render scale, sequential processing) when needed.
 */

export const TOOL_MEMORY_FACTORS = Object.freeze({
  'merge-pdf': 3,
  'split-pdf': 3,
  'extract-pages': 3,
  'remove-pages': 3,
  'organize-pdf': 3,
  'rotate-pdf': 2,
  'crop-pdf': 2,
  'resize-pdf': 2,
  'add-page-numbers': 3,
  'add-watermark': 3,
  'edit-pdf': 5,
  'compress-pdf': 6,
  'pdf-to-jpg': 8,
  'pdf-to-png': 8,
  'jpg-to-pdf': 4,
  'scan-to-pdf': 6,
  'pdf-to-word': 5,
  'pdf-to-powerpoint': 6,
  'pdf-to-excel': 5,
  'html-to-pdf': 3,
});

const MB = 1024 * 1024;
const GB = 1024 * MB;

/**
 * Returns a conservative safe peak memory budget in bytes based on `navigator.deviceMemory`.
 * Defaults to 4 GB device memory when unavailable (e.g. Safari/Firefox/Node).
 *
 * @returns {number}
 */
export function getSafeMemoryBudgetBytes() {
  const deviceMemGb =
    typeof navigator !== 'undefined' && Number(navigator.deviceMemory) > 0
      ? Number(navigator.deviceMemory)
      : 4;
  // Use 25% of reported device memory, clamped between 256 MB and 1 GB
  return Math.max(256 * MB, Math.min(1024 * MB, Math.round(deviceMemGb * GB * 0.25)));
}

/**
 * Estimates peak memory for a tool operation and decides whether to enable low-memory mode.
 *
 * @param {File | File[] | null} files
 * @param {string} toolSlug
 * @returns {{ estimatedBytes: number, budgetBytes: number, lowMemoryMode: boolean, warning: string | null }}
 */
export function evaluateMemoryGuard(files, toolSlug) {
  const list = Array.isArray(files) ? files : files ? [files] : [];
  const totalBytes = list.reduce((sum, f) => sum + (Number(f?.size) || 0), 0);
  const factor = TOOL_MEMORY_FACTORS[toolSlug] || 4;
  const estimatedBytes = totalBytes * factor;
  const budgetBytes = getSafeMemoryBudgetBytes();
  const lowMemoryMode = estimatedBytes > budgetBytes;

  const warning = lowMemoryMode
    ? `Large workload detected (~${Math.round(estimatedBytes / MB)} MB estimated peak vs ${Math.round(budgetBytes / MB)} MB safe budget). Switched to low-memory sequential mode to prevent tab crashes.`
    : null;

  return {
    estimatedBytes,
    budgetBytes,
    lowMemoryMode,
    warning,
  };
}
