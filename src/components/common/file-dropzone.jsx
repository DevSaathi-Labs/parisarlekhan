'use client';

import { useState, useRef } from 'react';
import { validateBatchQueue } from '@/utils/file-validator.js';
import { Icon } from '@/components/common/icon.jsx';
import { evaluateMemoryGuard } from '@/utils/memory-guard.js';
import { prefetchOnFileInteraction, resolveToolSlug } from '@/utils/prefetch-engine.js';
import styles from './file-dropzone.module.css';

/**
 * Format bytes into human-readable representation.
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/**
 * @param {Object} props
 * @param {File[]} props.files - Current array of valid selected files.
 * @param {(files: File[]) => void} props.onFilesChange - Update handler.
 * @param {boolean} [props.allowMultiple=false] - Whether multiple files are allowed.
 * @param {string[]} [props.acceptedExtensions=['.pdf']] - Permitted extensions.
 * @param {string} [props.description] - Guidance prompt.
 * @param {boolean} [props.disabled=false] - Disabled state.
 * @param {string} [props.toolSlug] - Optional tool slug for accurate prefetching and memory guard factors.
 */
export function FileDropzone({
  files,
  onFilesChange,
  allowMultiple = false,
  acceptedExtensions = ['.pdf'],
  description,
  disabled = false,
  toolSlug,
}) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);
  const fileInputRef = useRef(null);

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setIsDragOver(true);
      prefetchOnFileInteraction(toolSlug);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const processIncomingFiles = async (incomingFiles) => {
    if (disabled || !incomingFiles || incomingFiles.length === 0) return;
    prefetchOnFileInteraction(toolSlug);

    setValidationErrors([]);
    const { validFiles, rejected } = await validateBatchQueue(files, incomingFiles, {
      allowMultiple,
      acceptedExtensions,
    });

    if (rejected.length > 0) {
      setValidationErrors(rejected);
    }

    if (validFiles.length > 0) {
      if (allowMultiple) {
        onFilesChange([...files, ...validFiles]);
      } else {
        onFilesChange(validFiles);
      }
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer && e.dataTransfer.files) {
      await processIncomingFiles(e.dataTransfer.files);
    }
  };

  const handleInputChange = async (e) => {
    if (e.target.files) {
      await processIncomingFiles(e.target.files);
      // Reset input value to allow re-selecting same file after removal
      e.target.value = '';
    }
  };

  const handleRemoveFile = (indexToRemove) => {
    if (disabled) return;
    const updated = files.filter((_, idx) => idx !== indexToRemove);
    onFilesChange(updated);
  };

  const acceptString = acceptedExtensions.join(',');

  const resolvedSlug = resolveToolSlug(toolSlug) || 'compress-pdf';
  const memoryAdvisory =
    files.length > 0 && files.reduce((s, f) => s + (f?.size || 0), 0) >= 25 * 1024 * 1024
      ? evaluateMemoryGuard(files, resolvedSlug).warning
      : null;

  return (
    <div className={styles.container}>
      {/* Drop Target */}
      <div
        className={`${styles.dropzone} ${isDragOver ? styles.dragOver : ''} ${disabled ? styles.disabled : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !disabled && fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        tabIndex={disabled ? -1 : 0}
        role="button"
        aria-label="Select files by clicking or dragging and dropping"
      >
        <input
          ref={fileInputRef}
          type="file"
          className={styles.hiddenInput}
          multiple={allowMultiple}
          accept={acceptString}
          onChange={handleInputChange}
          disabled={disabled}
          tabIndex={-1}
        />

        <div className={styles.dropContent}>
          <div className={styles.uploadIcon}>
            <Icon name="upload" size={24} />
          </div>
          <h3 className={styles.dropPrompt}>
            {allowMultiple ? 'Select PDF files or drag them here' : 'Select a PDF file or drag it here'}
          </h3>
          <p className={styles.dropGuidance}>
            {description || `Accepted formats: ${acceptedExtensions.join(', ')}`}
          </p>
          <span className={styles.browseButton}>Browse Files</span>
        </div>
      </div>

      {/* Validation Rejection Notice */}
      {validationErrors.length > 0 && (
        <div className={styles.errorContainer} role="alert" aria-live="polite">
          <div className={styles.errorHeader}>
            <Icon name="alert-circle" size={18} className={styles.errorAlertIcon} />
            <strong>Some files could not be added:</strong>
          </div>
          <ul className={styles.errorList}>
            {validationErrors.map((err, idx) => (
              <li key={idx} className={styles.errorItem}>
                <span className={styles.errorFileName}>{err.name}:</span> {err.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Memory Guard Advisory for Large Files on Low-RAM Devices */}
      {memoryAdvisory && (
        <div className={styles.memoryNotice} role="status" aria-live="polite">
          <Icon name="info" size={16} />
          <span>{memoryAdvisory}</span>
        </div>
      )}

      {/* Selected File List */}
      {files.length > 0 && (
        <div className={styles.fileListSection}>
          <h4 className={styles.fileListHeading}>
            Selected {files.length === 1 ? 'Document' : `Documents (${files.length})`}
          </h4>
          <ul className={styles.fileList}>
            {files.map((file, idx) => (
              <li key={`${file.name}-${idx}`} className={styles.fileRow}>
                <div className={styles.fileInfo}>
                  <div className={styles.fileMeta}>
                    <span className={styles.fileName} title={file.name}>
                      {file.name}
                    </span>
                    <span className={styles.fileSize}>
                      {formatBytes(file.size)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className={styles.removeButton}
                  onClick={() => handleRemoveFile(idx)}
                  disabled={disabled}
                  aria-label={`Remove ${file.name}`}
                  title="Remove file"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
