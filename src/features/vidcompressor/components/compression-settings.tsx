'use client';

import type { BrowserCapabilities, SupportedOutputContainer } from '@/shared/browser/capabilities';
import type { VideoMetadata } from '@/features/vidcompressor/services/video-inspector';
import {
  getValidResolutionChoices,
  type CompressionPresetId,
  type ResolutionChoice,
} from '@/features/vidcompressor/config/presets';
import { CompressionPresets } from './compression-presets';
import styles from './vidcompressor.module.css';

interface CompressionSettingsProps {
  metadata: VideoMetadata;
  capabilities: BrowserCapabilities;
  presetId: CompressionPresetId;
  resolution: ResolutionChoice;
  resolutionResetNotice?: string | null;
  targetContainer: SupportedOutputContainer;
  disabled?: boolean;
  canStart: boolean;
  onPresetChange: (presetId: CompressionPresetId) => void;
  onResolutionChange: (resolution: ResolutionChoice) => void;
  onContainerChange: (container: SupportedOutputContainer) => void;
  onStartCompression: () => void;
}

export function CompressionSettings({
  metadata,
  capabilities,
  presetId,
  resolution,
  resolutionResetNotice,
  targetContainer,
  disabled = false,
  canStart,
  onPresetChange,
  onResolutionChange,
  onContainerChange,
  onStartCompression,
}: CompressionSettingsProps) {
  const resolutionOptions = getValidResolutionChoices(metadata.width, metadata.height);
  const formats: Array<{ id: SupportedOutputContainer; label: string; supported: boolean }> = [
    { id: 'mp4', label: 'MP4 (H.264 + AAC)', supported: capabilities.supportedOutputs.mp4 },
    { id: 'webm', label: 'WebM (VP9 + Opus)', supported: capabilities.supportedOutputs.webm },
  ];

  return (
    <section className={styles.surface} aria-label="Compression settings">
      <h2 className={styles.sectionTitle}>Compression settings</h2>
      <div className={styles.columnStack}>
        <CompressionPresets
          selectedPreset={presetId}
          disabled={disabled}
          onSelectPreset={onPresetChange}
        />

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Output resolution</legend>
          <div className={styles.pillGroup} role="radiogroup" aria-label="Output resolution">
            {resolutionOptions.map((opt) => {
              const isSelected = resolution === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={disabled || !opt.valid}
                  title={opt.reason}
                  className={`${styles.choiceButton} ${isSelected ? styles.choiceButtonSelected : ''}`}
                  onClick={() => onResolutionChange(opt.id)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {!resolutionOptions.some((opt) => opt.id !== 'original' && opt.valid) ? (
            <p className={styles.audioNote}>
              This video is already below the available resolution presets. Original resolution is recommended.
            </p>
          ) : null}
          {resolutionResetNotice ? (
            <p className={styles.audioNote} role="status">
              {resolutionResetNotice}
            </p>
          ) : null}
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Output format</legend>
          <div className={styles.pillGroup} role="radiogroup" aria-label="Output format">
            {formats.map((fmt) => {
              const isSelected = targetContainer === fmt.id;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={disabled || !fmt.supported}
                  title={fmt.supported ? undefined : `${fmt.label} encoding is not supported in this browser`}
                  className={`${styles.choiceButton} ${isSelected ? styles.choiceButtonSelected : ''}`}
                  onClick={() => onContainerChange(fmt.id)}
                >
                  {fmt.label}
                </button>
              );
            })}
          </div>
          {!resolutionOptions.some((opt) => opt.id !== 'original' && opt.valid) ? (
            <p className={styles.audioNote}>
              This video is already below the available resolution presets. Original resolution is recommended.
            </p>
          ) : null}
          {resolutionResetNotice ? (
            <p className={styles.audioNote} role="status">
              {resolutionResetNotice}
            </p>
          ) : null}
        </fieldset>

        <p className={styles.audioNote}>
          {metadata.hasAudio
            ? 'Audio track will be preserved and re-encoded for compatibility.'
            : 'No audio track detected in source video.'}
        </p>

        <button
          type="button"
          className={styles.primaryButton}
          disabled={disabled || !canStart}
          onClick={onStartCompression}
        >
          Compress video
        </button>
      </div>
    </section>
  );
}
