'use client';

import { useEffect, useState } from 'react';
import type { SupportedOutputContainer } from '@/shared/browser/capabilities';
import {
  getPresetDefaultResolution,
  type CompressionPresetId,
  type ResolutionChoice,
} from '@/features/vidcompressor/config/presets';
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
    if (state.metadata) {
      setResolution(
        getPresetDefaultResolution(presetId, state.metadata.width, state.metadata.height),
      );
    }
  }, [state.metadata, presetId]);

  const handleFileSelected = (file: File) => {
    setLocalInvalidError(null);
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
    if (state.metadata) {
      setResolution(
        getPresetDefaultResolution(nextPreset, state.metadata.width, state.metadata.height),
      );
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setLocalInvalidError(null);
    setPresetId('balanced');
    setResolution('original');
    reset();
  };

  const isProcessing =
    state.status === 'inspecting' ||
    state.status === 'preparing' ||
    state.status === 'compressing' ||
    state.status === 'finalizing';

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
            Reduce 8-bit SDR video file size locally using WebCodecs (up to 250 MiB in beta). Your video never leaves your device.{' '}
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

                <CompressionSettings
                  metadata={state.metadata}
                  capabilities={state.capabilities}
                  presetId={presetId}
                  resolution={resolution}
                  targetContainer={targetContainer}
                  disabled={isProcessing}
                  canStart={Boolean(state.compatibility?.isCompatible)}
                  onPresetChange={handlePresetChange}
                  onResolutionChange={setResolution}
                  onContainerChange={handleContainerChange}
                  onStartCompression={() =>
                    startCompression(selectedFile, presetId, targetContainer, resolution)
                  }
                />
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
