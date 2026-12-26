/**
 * @fileoverview Unified Page Selection and Range Parsing Utility.
 * Reusable across Split PDF, Extract Pages, Remove Pages, Rotate PDF,
 * Watermark, and Page Numbers.
 */

import { AppError } from '@/utils/error-model.js';

/**
 * @typedef {Object} ParsePageOptions
 * @property {boolean} [allowDuplicates=false] - Whether to allow duplicate page numbers.
 * @property {boolean} [preserveOrder=true] - Whether to preserve user's typed order instead of sorting ascending.
 */

/**
 * Parses a comma-separated page string (e.g., "1, 3, 5-8, 2") against a document's total page count.
 *
 * @param {string} inputStr - User-entered page range string.
 * @param {number} totalPages - Total pages in document (must be >= 1).
 * @param {ParsePageOptions} [options={}] - Configuration options.
 * @returns {number[]} Array of 1-based page numbers.
 */
export function parsePageSelection(inputStr, totalPages, options = {}) {
  const { allowDuplicates = false, preserveOrder = true } = options;

  if (typeof totalPages !== 'number' || isNaN(totalPages) || totalPages < 1) {
    throw AppError.validation('Total page count must be a positive integer.');
  }

  if (!inputStr || typeof inputStr !== 'string') {
    throw AppError.validation('Please enter a page range (e.g. 1-3, 5).');
  }

  const rawTokens = inputStr.split(',').map((t) => t.trim()).filter(Boolean);
  if (rawTokens.length === 0) {
    throw AppError.validation('Please specify at least one valid page number or range.');
  }

  const result = [];
  const seen = new Set();

  for (const token of rawTokens) {
    if (token.includes('-')) {
      const rangeParts = token.split('-').map((s) => s.trim());
      if (rangeParts.length !== 2) {
        throw AppError.validation(`Invalid range format: "${token}". Use "start-end" (e.g. 1-4).`);
      }

      if (!/^\d+$/.test(rangeParts[0]) || !/^\d+$/.test(rangeParts[1])) {
        throw AppError.validation(`Invalid page numbers in range: "${token}". Must be positive integers.`);
      }

      const start = Number(rangeParts[0]);
      const end = Number(rangeParts[1]);

      if (start <= 0 || end <= 0) {
        throw AppError.validation(`Invalid page numbers in range: "${token}". Must be positive integers.`);
      }

      if (start > end) {
        throw AppError.validation(`Invalid range "${token}": start page cannot be greater than end page.`);
      }

      for (let p = start; p <= end; p++) {
        if (p > totalPages) {
          throw AppError.validation(`Page ${p} exceeds total document pages (${totalPages}).`);
        }
        if (allowDuplicates || !seen.has(p)) {
          seen.add(p);
          result.push(p);
        }
      }
    } else {
      if (!/^\d+$/.test(token)) {
        throw AppError.validation(`Invalid page number: "${token}". Must be a positive integer.`);
      }

      const pageNum = Number(token);
      if (pageNum <= 0) {
        throw AppError.validation(`Invalid page number: "${token}". Must be a positive integer.`);
      }

      if (pageNum > totalPages) {
        throw AppError.validation(`Page ${pageNum} exceeds total document pages (${totalPages}).`);
      }

      if (allowDuplicates || !seen.has(pageNum)) {
        seen.add(pageNum);
        result.push(pageNum);
      }
    }
  }

  if (result.length === 0) {
    throw AppError.validation('No valid pages found in the specified input.');
  }

  if (!preserveOrder) {
    return result.sort((a, b) => a - b);
  }

  return result;
}

/**
 * Formats an array of page numbers into a clean, human-readable range string (e.g. "1-3, 5, 8-10").
 *
 * @param {number[]} pageNumbers - Array of 1-based page numbers.
 * @returns {string} Formatted range string.
 */
export function formatPageSelection(pageNumbers) {
  if (!Array.isArray(pageNumbers) || pageNumbers.length === 0) {
    return '';
  }

  const sorted = Array.from(new Set(pageNumbers))
    .filter((n) => typeof n === 'number' && !isNaN(n) && n > 0)
    .sort((a, b) => a - b);
  if (sorted.length === 0) return '';

  const ranges = [];
  let rangeStart = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    if (current === prev + 1) {
      prev = current;
    } else {
      ranges.push(rangeStart === prev ? `${rangeStart}` : `${rangeStart}-${prev}`);
      rangeStart = current;
      prev = current;
    }
  }
  ranges.push(rangeStart === prev ? `${rangeStart}` : `${rangeStart}-${prev}`);

  return ranges.join(', ');
}

/**
 * Inverts a selection of pages: given a total number of pages and pages to remove,
 * returns the array of remaining pages in ascending order.
 *
 * @param {number[]} pagesToRemove - Pages marked for removal.
 * @param {number} totalPages - Total pages in original document.
 * @returns {number[]} Remaining pages in ascending order.
 */
export function invertPageSelection(pagesToRemove, totalPages) {
  if (typeof totalPages !== 'number' || totalPages < 1) {
    throw AppError.validation('Total page count must be at least 1.');
  }

  const removeSet = new Set(pagesToRemove);
  const remaining = [];

  for (let p = 1; p <= totalPages; p++) {
    if (!removeSet.has(p)) {
      remaining.push(p);
    }
  }

  return remaining;
}
