'use client';

import { useState, useRef, useEffect } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import { LIMITS } from '@/config/limits.js';
import { formatBytes } from '@/components/common/file-dropzone.jsx';
import {
  validateAssignmentFile,
  createAssignmentSourceItem,
  SUPPORTED_ASSIGNMENT_EXTENSIONS,
} from '@/operations/smart-assignment.js';
import styles from './smart-assignment-import.module.css';

function mapAssignmentImportError(errorMsg, fileSize = 100) {
  const lower = (errorMsg || '').toLowerCase();
  if (lower.includes('empty') || fileSize === 0) {
    return 'This file is empty (0 bytes). Please select a file containing document pages.';
  }
  if (lower.includes('exceeds')) {
    return 'This file is too large (maximum 50 MB per file). Please select a smaller file or split it.';
  }
  if (lower.includes('password') || lower.includes('encrypted')) {
    return 'This PDF is password-protected. Please remove the password before adding it.';
  }
  if (lower.includes('corrupt') || lower.includes('signature')) {
    return 'This file could not be read or appears damaged. Please re-export or re-photograph the page.';
  }
  return "This file doesn't appear to be a supported PDF or image. Try another file.";
}

/**
 * Validates incoming candidate files against batch count, duplicate signatures,
 * batch byte limit, and magic-byte content validation without mutating existing items.
 * Reused by both Step 2 ("Add files") and Step 3 ("Add more files").
 *
 * @param {FileList | File[]} fileList
 * @param {Array<{ id: string, file: File, type: 'pdf' | 'image', name: string, size: number }>} existingItems
 * @param {{ excludeItemId?: string | null }} [options]
 * @returns {Promise<{ validItems: Array<Object>, rejections: Array<{ name: string, reason: string }> }>}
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
  let currentTotalBytes = baselineItems.reduce((sum, item) => sum + item.file.size, 0);

  for (const file of incomingArray) {
    if (baselineItems.length + validItems.length >= LIMITS.MAX_MERGE_FILE_COUNT) {
      rejections.push({
        name: file.name,
        reason: `Batch limit reached (${LIMITS.MAX_MERGE_FILE_COUNT} files maximum).`,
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

    if (currentTotalBytes + file.size > LIMITS.MAX_TOTAL_BATCH_BYTES) {
      const maxMb = Math.round(LIMITS.MAX_TOTAL_BATCH_BYTES / (1024 * 1024));
      rejections.push({
        name: file.name,
        reason: `Adding this file exceeds the total combined batch limit of ${maxMb} MB.`,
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

    existingKeys.add(fileKey);
    currentTotalBytes += file.size;
    validItems.push(createAssignmentSourceItem(file, validation.type));
  }

  return { validItems, rejections };
}

/**
 * Smart Assignment Multi-File Import Component (Step 2).
 * Supports PDF documents and photos (JPG, PNG, WebP) with real signature validation,
 * real size/batch limits display, duplicate handling, per-file replacement, and removal.
 */
export function SmartAssignmentImport({ items, onItemsChange, disabled = false }) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [rejectedFiles, setRejectedFiles] = useState([]);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [replaceTargetId, setReplaceTargetId] = useState(null);
  const fileInputRef = useRef(null);
  const replaceInputRef = useRef(null);

  useEffect(() => {
    if (items.length === 0 && rejectedFiles.length > 0) {
      setRejectedFiles([]);
    }
  }, [items.length, rejectedFiles.length]);

  const maxFileMb = Math.round(LIMITS.MAX_FILE_SIZE_BYTES / (1024 * 1024));
  const maxBatchMb = Math.round(LIMITS.MAX_TOTAL_BATCH_BYTES / (1024 * 1024));

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (disabled || !e.dataTransfer?.files) return;
    await processIncomingFiles(e.dataTransfer.files);
  };

  const handleFileInputChange = async (e) => {
    if (disabled || !e.target.files) return;
    await processIncomingFiles(e.target.files);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const processIncomingFiles = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    setIsProcessingFiles(true);
    const { validItems, rejections } = await validateAndBuildAssignmentFiles(fileList, items);

    if (rejections.length > 0) {
      setRejectedFiles((prev) => [...prev, ...rejections]);
    }
    if (validItems.length > 0) {
      onItemsChange([...items, ...validItems]);
    }
    setIsProcessingFiles(false);
  };

  const handleTriggerReplace = (itemId) => {
    if (disabled) return;
    setReplaceTargetId(itemId);
    replaceInputRef.current?.click();
  };

  const handleReplaceInputChange = async (e) => {
    const file = e.target.files?.[0];
    const targetId = replaceTargetId;
    setReplaceTargetId(null);
    if (replaceInputRef.current) {
      replaceInputRef.current.value = '';
    }
    if (disabled || !file || !targetId) return;

    setIsProcessingFiles(true);
    const { validItems, rejections } = await validateAndBuildAssignmentFiles([file], items, {
      excludeItemId: targetId,
    });

    if (rejections.length > 0) {
      setRejectedFiles((prev) => [...prev, ...rejections]);
    }

    if (validItems.length > 0) {
      const replacement = validItems[0];
      const nextItems = items.map((item) => (item.id === targetId ? replacement : item));
      onItemsChange(nextItems);
    }

    setIsProcessingFiles(false);
  };

  const handleRemoveItem = (idToRemove) => {
    onItemsChange(items.filter((item) => item.id !== idToRemove));
  };

  const handleDismissRejection = (indexToRemove) => {
    setRejectedFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const totalBytes = items.reduce((sum, item) => sum + item.size, 0);

  return (
    <div className={styles.container}>
      {/* Single-file hidden input for Replace action */}
      <input
        ref={replaceInputRef}
        type="file"
        accept={SUPPORTED_ASSIGNMENT_EXTENSIONS.join(',')}
        className={styles.hiddenInput}
        onChange={handleReplaceInputChange}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
      />

      {/* Multi-file Dropzone Region */}
      <div
        className={`${styles.dropzone} ${isDragOver ? styles.dragOver : ''} ${disabled ? styles.disabled : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !disabled && fileInputRef.current?.click()}
        role="button"
        tabIndex={disabled ? -1 : 0}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        aria-label="Select PDFs or photos to include in your assignment"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={SUPPORTED_ASSIGNMENT_EXTENSIONS.join(',')}
          className={styles.hiddenInput}
          onChange={handleFileInputChange}
          disabled={disabled}
          tabIndex={-1}
        />

        <div className={styles.iconCircle}>
          <Icon name="image-to-pdf" size={26} aria-hidden="true" />
        </div>

        <div className={styles.dropzoneText}>
          <span className={styles.primaryPrompt}>
            {isProcessingFiles ? 'Checking selected files...' : 'Choose PDFs or photos, or drop them here'}
          </span>
          <span className={styles.secondaryPrompt}>
            Accepted: PDF, JPG, PNG, WebP &middot; Up to {maxFileMb} MB per file &middot; Max {LIMITS.MAX_MERGE_FILE_COUNT} files ({maxBatchMb} MB total)
          </span>
        </div>
      </div>

      {/* Validation Errors for Rejected Files */}
      {rejectedFiles.length > 0 && (
        <div className={styles.rejectionCard} role="alert" aria-label="Files that could not be added">
          <div className={styles.rejectionHeader}>
            <div className={styles.rejectionTitle}>
              <Icon name="alert-circle" size={18} aria-hidden="true" />
              <span>Some files could not be added ({rejectedFiles.length})</span>
            </div>
            <button type="button" className={styles.dismissAllBtn} onClick={() => setRejectedFiles([])}>
              Dismiss all
            </button>
          </div>

          <ul className={styles.rejectionList}>
            {rejectedFiles.map((rejection, idx) => (
              <li key={`${rejection.name}-${idx}`} className={styles.rejectionItem}>
                <div className={styles.rejectionInfo}>
                  <strong className={styles.rejectionFileName}>{rejection.name}:</strong>{' '}
                  <span>{rejection.reason}</span>
                </div>
                <button
                  type="button"
                  className={styles.dismissBtn}
                  onClick={() => handleDismissRejection(idx)}
                  aria-label={`Dismiss warning for ${rejection.name}`}
                >
                  &times;
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Selected Files List */}
      {items.length > 0 && (
        <div className={styles.filesSection}>
          <div className={styles.filesHeader}>
            <div className={styles.filesCount}>
              <span className={styles.countBadge}>{items.length}</span>
              <span className={styles.countText}>
                {items.length === 1 ? '1 file added' : `${items.length} files added`} ({formatBytes(totalBytes)})
              </span>
            </div>
            <span className={styles.filesHint}>Next: arrange pages in Step 3</span>
          </div>

          <ul className={styles.fileList} aria-label="Selected files">
            {items.map((item, index) => (
              <li key={item.id} className={styles.fileItem}>
                <div className={styles.fileItemLead}>
                  <span className={styles.fileItemIndex}>{index + 1}</span>
                  <div className={styles.fileItemIcon}>
                    <Icon name={item.type === 'pdf' ? 'split' : 'image-to-pdf'} size={18} aria-hidden="true" />
                  </div>
                  <div className={styles.fileItemDetails}>
                    <span className={styles.fileName} title={item.name}>
                      {item.name}
                    </span>
                    <div className={styles.fileMeta}>
                      <span className={styles.fileTypeBadge}>{item.type.toUpperCase()}</span>
                      <span className={styles.fileSize}>{formatBytes(item.size)}</span>
                    </div>
                  </div>
                </div>

                <div className={styles.fileItemActions}>
                  <button
                    type="button"
                    className={styles.replaceBtn}
                    onClick={() => handleTriggerReplace(item.id)}
                    disabled={disabled}
                    aria-label={`Replace ${item.name}`}
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    className={styles.removeBtn}
                    onClick={() => handleRemoveItem(item.id)}
                    disabled={disabled}
                    aria-label={`Remove ${item.name}`}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
