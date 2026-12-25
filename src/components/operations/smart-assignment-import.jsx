'use client';

import { useState, useRef, useEffect } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import {
  ASSIGNMENT_LIMITS,
  SUPPORTED_ASSIGNMENT_EXTENSIONS,
  calculateAssignmentCapacity,
  formatDecimalMb,
  validateAndBuildAssignmentFiles,
} from '@/operations/smart-assignment.js';
import styles from './smart-assignment-import.module.css';

export { validateAndBuildAssignmentFiles };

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

  const maxFileMb = Math.round(ASSIGNMENT_LIMITS.MAX_FILE_SIZE_BYTES / ASSIGNMENT_LIMITS.BYTES_PER_MB);
  const maxBatchMb = Math.round(ASSIGNMENT_LIMITS.MAX_TOTAL_SIZE_BYTES / ASSIGNMENT_LIMITS.BYTES_PER_MB);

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

  const capacity = calculateAssignmentCapacity(items);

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
        aria-busy={isProcessingFiles}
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
            {isProcessingFiles ? 'Checking selected files...' : 'Choose PDFs or photos, or drop them here.'}
          </span>
          <span className={styles.secondaryPrompt}>
            Accepted: PDF, JPG, PNG, WebP.
          </span>
          <span className={styles.secondaryPrompt}>
            Up to {maxFileMb} MB per file &middot; Max {ASSIGNMENT_LIMITS.MAX_FILE_COUNT} files ({maxBatchMb} MB total).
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
              <span className={styles.countBadge}>{capacity.fileCount}</span>
              <span className={styles.countText}>
                {capacity.fileCount} of {ASSIGNMENT_LIMITS.MAX_FILE_COUNT} files selected
              </span>
            </div>
            <span className={styles.filesHint}>
              Total size: {formatDecimalMb(capacity.totalBytes)} / {maxBatchMb} MB &middot; {capacity.remainingFiles} files ({formatDecimalMb(capacity.remainingBytes)}) remaining
            </span>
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
                      <span className={styles.fileSize}>{formatDecimalMb(item.size)}</span>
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
