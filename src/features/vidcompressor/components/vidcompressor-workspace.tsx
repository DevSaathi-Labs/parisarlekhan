'use client';

import { useEffect, useState } from 'react';
import type { SupportedOutputContainer } from '@/shared/browser/capabilities';
import {
  MAX_IN_MEMORY_OUTPUT_BYTES,
  getMaxInputBytes,
  getValidResolutionChoices,
  type CompressionPresetId,
  type ResolutionChoice,
} from '@/features/vidcompressor/config/presets';
import { buildOutputFilename } from '@/features/vidcompressor/services/compression-engine';
import { formatBytes } from '@/features/vidcompressor/utils/format';
import { useCompressorWorker } from '@/features/vidcompressor/hooks/use-compressor-worker';
import { BrowserSupportMessage } from './browser-support-message';
import { ErrorMessage } from './error-message';
import { UploadDropzone } from './upload-dropzone';
import { VideoPreview } from './video-preview';
import { VideoFileDetails } from './video-file-details';
import { CompressionSettings } from './compression-settings';
import { CompressionProgress } from './compression-progress';
import { CompressionResult } from './compression-result';
import styles from './vidcompressor.module.css';

export function VidCompressorWorkspace() {
  const { state, checkCapabilities, inspectFile, startCompression, cancelCompression, reset } =
    useCompressorWorker();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localInvalidError, setLocalInvalidError] = useState<string | null>(null);
  const [presetId, setPresetId] = useState<CompressionPresetId>('balanced');
  const [resolution, setResolution] = useState<ResolutionChoice>('original');
  const [resolutionResetNotice, setResolutionResetNotice] = useState<string | null>(null);
  const [targetContainer, setTargetContainer] = useState<SupportedOutputContainer>('mp4');

  useEffect(() => {
    checkCapabilities();
  }, [checkCapabilities]);

  useEffect(() => {
    if (!state.capabilities) return;
    if (state.capabilities.supportedOutputs.mp4) {
      setTargetContainer('mp4');
    } else if (state.capabilities.supportedOutputs.webm) {
      setTargetContainer('webm');
    }
  }, [state.capabilities]);

  useEffect(() => {
    if (!state.metadata) return;
    const validChoices = getValidResolutionChoices(state.metadata.width, state.metadata.height);
    const current = validChoices.find((opt) => opt.id === resolution);
    if (!current || !current.valid) {
      setResolution('original');
      setResolutionResetNotice(
        'Previously selected resolution is higher than this video; reset to Original.',
      );
    }
  }, [state.metadata, resolution]);

  const handleFileSelected = (file: File) => {
    setLocalInvalidError(null);
    setResolutionResetNotice(null);
    setSelectedFile(file);
    inspectFile(file, targetContainer);
  };

  const handleInvalidFile = (reason: string) => {
    setLocalInvalidError(reason);
  };

  const handleContainerChange = (nextContainer: SupportedOutputContainer) => {
    setTargetContainer(nextContainer);
    if (selectedFile) {
      inspectFile(selectedFile, nextContainer);
    }
  };

  const handlePresetChange = (nextPreset: CompressionPresetId) => {
    setPresetId(nextPreset);
  };

  const handleResolutionChange = (nextResolution: ResolutionChoice) => {
    setResolutionResetNotice(null);
    setResolution(nextResolution);
  };

  const handleReset = () => {
    setSelectedFile(null);
    setLocalInvalidError(null);
    setResolutionResetNotice(null);
    setPresetId('balanced');
    setResolution('original');
    reset();
  };

  const isProcessing =
    state.status === 'inspecting' ||
    state.status === 'preparing' ||
    state.status === 'compressing' ||
    state.status === 'finalizing';

  const supportsDirectDiskStreaming = Boolean(state.capabilities?.supportsDirectDiskStreaming);
  const maxInputBytes = getMaxInputBytes(supportsDirectDiskStreaming);
  const requiresDirectDiskStream = Boolean(selectedFile && selectedFile.size > MAX_IN_MEMORY_OUTPUT_BYTES);

  const handleStartCompression = async () => {
    if (!selectedFile) return;
    if (requiresDirectDiskStream) {
      if (!supportsDirectDiskStreaming) {
        setLocalInvalidError(
          `"${selectedFile.name}" (${formatBytes(selectedFile.size)}) exceeds the 250 MiB limit for this browser.`,
        );
        return;
      }
      const picker = (window as unknown as {
        showSaveFilePicker?: (options?: Record<string, unknown>) => Promise<FileSystemFileHandle>;
      }).showSaveFilePicker;
      if (typeof picker !== 'function') {
        setLocalInvalidError('Your browser does not support direct-to-disk file saving.');
        return;
      }
      try {
        const suggestedName = buildOutputFilename(selectedFile.name, targetContainer);
        const accept =
          targetContainer === 'webm'
            ? { 'video/webm': ['.webm'] }
            : { 'video/mp4': ['.mp4'] };
        const handle = await picker({
          suggestedName,
          types: [{ description: `${targetContainer.toUpperCase()} Video`, accept }],
        });
        startCompression(selectedFile, presetId, targetContainer, resolution, handle);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        setLocalInvalidError('Could not open the output file destination. Please check folder permissions and try again.');
      }
      return;
    }
    startCompression(selectedFile, presetId, targetContainer, resolution);
  };

  const browserUnsupported =
    (state.capabilities !== null && !state.capabilities.supported) ||
    (state.status === 'unsupported' && !selectedFile);
  const activeErrorMessage = localInvalidError || (state.status === 'failed' || state.status === 'unsupported' ? state.errorMessage : null);

  return (
    <div className={styles.pageShell}>
      <div className={styles.container}>
        <header className={styles.header}>
          <span className={styles.eyebrow}>DevSaathi Labs · VidCompressor</span>
          <h1 className={styles.title}>Compress video in your browser</h1>
          <p className={styles.subtitle}>
            {supportsDirectDiskStreaming
              ? 'Supports videos up to 1 GiB on compatible browsers and devices.'
              : 'Supports videos up to 250 MiB on this browser.'}{' '}
            Your video never leaves your device.{' '}
            <a href="/vidcompressor/privacy" style={{ color: '#0042ff', fontWeight: 500 }}>
              How privacy works
            </a>
            {' · '}
            <a
              href="mailto:feedback.devsaathilabs@gmail.com?subject=%5BVidCompressor%20Beta%20Feedback%5D"
              style={{ color: '#0042ff', fontWeight: 500 }}
            >
              Send beta feedback
            </a>
          </p>
        </header>

        {browserUnsupported ? (
          <BrowserSupportMessage capabilities={state.capabilities} fallbackReason={state.errorMessage} />
        ) : (
          <>
            {!state.output ? (
              <UploadDropzone
                selectedFile={selectedFile}
                disabled={isProcessing}
                maxInputBytes={maxInputBytes}
                supportsDirectDiskStreaming={supportsDirectDiskStreaming}
                onFileSelected={handleFileSelected}
                onInvalidFile={handleInvalidFile}
              />
            ) : null}

            {activeErrorMessage && !browserUnsupported ? (
              <ErrorMessage
                code={localInvalidError ? 'INVALID_VIDEO_FILE' : state.errorCode}
                message={activeErrorMessage}
                onDismiss={handleReset}
              />
            ) : null}

            {state.status === 'canceled' ? (
              <section className={styles.softSurface} role="status" aria-live="polite">
                <p className={styles.alertBody}>
                  Compression was canceled. You can adjust settings and run again, or choose another video.
                </p>
              </section>
            ) : null}

            <CompressionProgress
              status={state.status}
              progress={state.progress}
              processedDuration={state.processedDuration}
              totalDurationSeconds={state.metadata?.durationSeconds ?? null}
              onCancel={cancelCompression}
            />

            {state.output ? (
              <CompressionResult output={state.output} onReset={handleReset} />
            ) : null}

            {selectedFile && state.metadata && state.capabilities && !state.output ? (
              <div className={styles.workspaceGrid}>
                <div className={styles.columnStack}>
                  <VideoPreview source={selectedFile} title="Original video preview" />
                  <VideoFileDetails metadata={state.metadata} />
                </div>

                <div className={styles.columnStack}>
                  {requiresDirectDiskStream ? (
                    <section className={styles.softSurface} role="note" aria-label="Direct-to-disk streaming notice">
                      <p className={styles.audioNote}>
                        Large-file direct-to-disk mode: {formatBytes(selectedFile.size)} exceeds the 250 MiB in-memory buffer limit. Your browser will ask where to save the output file before compression begins.
                      </p>
                    </section>
                  ) : null}
                  <CompressionSettings
                    metadata={state.metadata}
                    capabilities={state.capabilities}
                    presetId={presetId}
                    resolution={resolution}
                    resolutionResetNotice={resolutionResetNotice}
                    targetContainer={targetContainer}
                    disabled={isProcessing}
                    canStart={Boolean(state.compatibility?.isCompatible)}
                    onPresetChange={handlePresetChange}
                    onResolutionChange={handleResolutionChange}
                    onContainerChange={handleContainerChange}
                    onStartCompression={handleStartCompression}
                  />
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
