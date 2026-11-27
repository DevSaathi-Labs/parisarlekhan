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

/**
 * Smart Assignment Multi-File Import Component.
 * Supports PDF documents and photos (JPG, PNG, WebP) with:
 * - Drag & drop and click-to-select
 * - Multi-file intake in initial selection and subsequent additions
 * - Individual file validation and detailed error reporting
 * - Preservation of valid files when another file is rejected
 * - Safe file removal and replacement
 * - Pure client-side memory safety (no server upload, no localStorage)
 *
 * @param {Object} props
 * @param {Array<{ id: string, file: File, type: 'pdf' | 'image', name: string, size: number }>} props.items - Imported items.
 * @param {(items: Array<{ id: string, file: File, type: 'pdf' | 'image', name: string, size: number }>) => void} props.onItemsChange - Update handler.
 * @param {boolean} [props.disabled=false]
 */
export function SmartAssignmentImport({ items, onItemsChange, disabled = false }) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [rejectedFiles, setRejectedFiles] = useState([]);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const fileInputRef = useRef(null);

  // Clear rejections when items list is emptied (e.g. session reset)
  useEffect(() => {
    if (items.length === 0 && rejectedFiles.length > 0) {
      setRejectedFiles([]);
    }
  }, [items.length, rejectedFiles.length]);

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
    // Reset file input value so selecting the exact same file again triggers change event
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  /**
   * Validates each incoming file individually.
   * Preserves existing valid files and reports individual rejected items with reasons.
   */
  const processIncomingFiles = async (fileList) => {
    setIsProcessingFiles(true);
    const newRejections = [];
    const newValidItems = [];

    const incomingArray = Array.from(fileList);

    // Existing signature keys for duplicate detection
    const existingKeys = new Set(
      items.map((item) => `${item.file.name}-${item.file.size}-${item.file.lastModified}`)
    );

    // Calculate current batch size
    let currentTotalBytes = items.reduce((sum, item) => sum + item.file.size, 0);

    for (const file of incomingArray) {
      // 1. Check max count limit
      if (items.length + newValidItems.length >= LIMITS.MAX_MERGE_FILE_COUNT) {
        newRejections.push({
          name: file.name,
          reason: `Batch limit reached (${LIMITS.MAX_MERGE_FILE_COUNT} files maximum).`,
        });
        continue;
      }

      // 2. Check duplicate detection
      const fileKey = `${file.name}-${file.size}-${file.lastModified}`;
      if (existingKeys.has(fileKey)) {
        newRejections.push({
          name: file.name,
          reason: 'Duplicate file: this exact document or image is already added.',
        });
        continue;
      }

      // 3. Check combined total byte limit
      if (currentTotalBytes + file.size > LIMITS.MAX_TOTAL_BATCH_BYTES) {
        const maxMb = Math.round(LIMITS.MAX_TOTAL_BATCH_BYTES / (1024 * 1024));
        newRejections.push({
          name: file.name,
          reason: `Adding this file exceeds the total combined batch limit of ${maxMb} MB.`,
        });
        continue;
      }

      // 4. Validate file format, size, and binary magic bytes
      const validation = await validateAssignmentFile(file);
      if (!validation.isValid) {
        let userReason = "This file doesn't appear to be a supported PDF or image. Try another file.";
        if (validation.error?.includes('empty') || file.size === 0) {
          userReason = 'This file is empty (0 bytes). Please select a file containing document pages.';
        } else if (validation.error?.includes('exceeds')) {
          userReason = 'This file is too large (maximum 50 MB per file). Please select a smaller file or split it.';
        } else if (validation.error?.includes('password') || validation.error?.includes('encrypted')) {
          userReason = 'This PDF is password-protected. Please remove the password before adding it.';
        } else if (validation.error?.includes('corrupt') || validation.error?.includes('signature')) {
          userReason = 'This file could not be read or appears damaged. Please re-export or re-photograph the page.';
        }

        newRejections.push({
          name: file.name,
          reason: userReason,
        });
        continue;
      }

      // File is accepted
      existingKeys.add(fileKey);
      currentTotalBytes += file.size;
      const sourceItem = createAssignmentSourceItem(file, validation.type);
      newValidItems.push(sourceItem);
    }

    if (newRejections.length > 0) {
      setRejectedFiles((prev) => [...prev, ...newRejections]);
    }

    if (newValidItems.length > 0) {
      onItemsChange([...items, ...newValidItems]);
    }

    setIsProcessingFiles(false);
  };

  const handleRemoveItem = (idToRemove) => {
    const updated = items.filter((item) => item.id !== idToRemove);
    onItemsChange(updated);
  };

  const handleDismissRejection = (indexToRemove) => {
    setRejectedFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleClearAllRejections = () => {
    setRejectedFiles([]);
  };

  const totalBytes = items.reduce((sum, item) => sum + item.size, 0);

  return (
    <div className={styles.container}>
      {/* Dropzone Region */}
      <div
        className={`${styles.dropzone} ${isDragOver ? styles.dragOver : ''} ${
          disabled ? styles.disabled : ''
        }`}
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
        aria-label="Upload homework PDFs or phone scan images"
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
          <Icon name="image-to-pdf" size={28} />
        </div>

        <div className={styles.dropzoneText}>
          <span className={styles.primaryPrompt}>
            {isProcessingFiles
              ? 'Verifying files...'
              : 'Choose files or drag and drop here'}
          </span>
          <span className={styles.secondaryPrompt}>
            Accepts PDFs and photos (JPG, PNG, WebP) &middot; Up to 50 MB per file
          </span>
        </div>
      </div>

      {/* Rejected Files Warnings */}
      {rejectedFiles.length > 0 && (
        <div className={styles.rejectionCard} role="alert" aria-label="Rejected files">
          <div className={styles.rejectionHeader}>
            <div className={styles.rejectionTitle}>
              <Icon name="alert-circle" size={18} />
              <span>Some files could not be added ({rejectedFiles.length})</span>
            </div>
            <button
              type="button"
              className={styles.dismissAllBtn}
              onClick={handleClearAllRejections}
            >
              Dismiss all
            </button>
          </div>

          <ul className={styles.rejectionList}>
            {rejectedFiles.map((rejection, idx) => (
              <li key={`${rejection.name}-${idx}`} className={styles.rejectionItem}>
                <div className={styles.rejectionInfo}>
                  <strong className={styles.rejectionFileName}>{rejection.name}:</strong>{' '}
                  <span className={styles.rejectionReason}>{rejection.reason}</span>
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
                {items.length === 1 ? 'File added' : 'Files added'} ({formatBytes(totalBytes)})
              </span>
            </div>
            <span className={styles.filesHint}>
              Pages will be arranged in step 3
            </span>
          </div>

          <ul className={styles.fileList} role="list" aria-label="Selected assignment files">
            {items.map((item, index) => (
              <li key={item.id} className={styles.fileItem}>
                <div className={styles.fileItemIndex}>{index + 1}</div>

                <div className={styles.fileItemIcon}>
                  <Icon name={item.type === 'pdf' ? 'split' : 'image-to-pdf'} size={20} />
                </div>

                <div className={styles.fileItemDetails}>
                  <span className={styles.fileName} title={item.name}>
                    {item.name}
                  </span>
                  <div className={styles.fileMeta}>
                    <span className={styles.fileTypeBadge}>
                      {item.type.toUpperCase()}
                    </span>
                    <span className={styles.fileSize}>{formatBytes(item.size)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  className={styles.removeBtn}
                  onClick={() => handleRemoveItem(item.id)}
                  title={`Remove ${item.name}`}
                  aria-label={`Remove ${item.name}`}
                >
                  <Icon name="alert-circle" size={16} />
                  <span>Remove</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
