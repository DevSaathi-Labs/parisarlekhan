'use client';

import { useCallback, useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { MAX_IN_MEMORY_OUTPUT_BYTES } from '@/features/vidcompressor/config/presets';
import { formatBytes } from '@/features/vidcompressor/utils/format';
import styles from './vidcompressor.module.css';

const ALLOWED_EXTENSIONS = new Set(['mp4', 'mov', 'm4v', 'webm', 'mkv']);

interface UploadDropzoneProps {
  selectedFile: File | null;
  disabled?: boolean;
  maxInputBytes?: number;
  supportsDirectDiskStreaming?: boolean;
  onFileSelected: (file: File) => void;
  onInvalidFile: (reason: string) => void;
}

function isLikelyVideoFile(file: File): boolean {
  if (file.type && file.type.startsWith('video/')) return true;
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  return ALLOWED_EXTENSIONS.has(ext);
}

export function UploadDropzone({
  selectedFile,
  disabled = false,
  maxInputBytes = MAX_IN_MEMORY_OUTPUT_BYTES,
  supportsDirectDiskStreaming = false,
  onFileSelected,
  onInvalidFile,
}: UploadDropzoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      if (files.length > 1) {
        onInvalidFile('Select one video file at a time.');
        return;
      }
      const file = files[0];
      if (file.size === 0) {
        onInvalidFile(`"${file.name}" is empty (0 bytes).`);
        return;
      }
      if (file.size > maxInputBytes) {
        onInvalidFile(
          `"${file.name}" (${formatBytes(file.size)}) exceeds the ${formatBytes(maxInputBytes)} limit supported on this browser. Please choose a smaller clip.`,
        );
        return;
      }
      if (!isLikelyVideoFile(file)) {
        onInvalidFile(`"${file.name}" does not appear to be a supported video file (MP4, MOV, WebM, MKV).`);
        return;
      }
      onFileSelected(file);
    },
    [maxInputBytes, onFileSelected, onInvalidFile],
  );

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFile(event.target.files);
    event.target.value = '';
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    handleFile(event.dataTransfer?.files || null);
  };

  return (
    <section className={styles.surface} aria-label="Upload video">
      <h2 className={styles.sectionTitle}>Select video file</h2>
      <label
        htmlFor={inputId}
        className={`${styles.dropzone} ${isDragging ? styles.dropzoneActive : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="video/*,.mp4,.mov,.m4v,.webm,.mkv"
          className={styles.dropzoneInput}
          disabled={disabled}
          onChange={onChange}
          aria-describedby={`${inputId}-hint`}
        />
        <span className={styles.dropzoneTitle}>
          {selectedFile ? selectedFile.name : 'Drop a video here or choose a file'}
        </span>
        <span id={`${inputId}-hint`} className={styles.dropzoneHint}>
          {selectedFile
            ? `${formatBytes(selectedFile.size)} · Processed locally on your device, never uploaded`
            : supportsDirectDiskStreaming
              ? 'Supports videos up to 1 GiB on compatible browsers and devices (MP4, MOV, WebM, MKV).'
              : 'Supports videos up to 250 MiB on this browser (MP4, MOV, WebM, MKV).'}
        </span>
        <span className={styles.primaryButton} aria-hidden="true">
          {selectedFile ? 'Replace video' : 'Choose video'}
        </span>
      </label>
    </section>
  );
}
