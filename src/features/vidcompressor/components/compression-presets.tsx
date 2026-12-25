'use client';

import {
  COMPRESSION_PRESETS,
  type CompressionPresetId,
} from '@/features/vidcompressor/config/presets';
import styles from './vidcompressor.module.css';

interface CompressionPresetsProps {
  selectedPreset: CompressionPresetId;
  disabled?: boolean;
  onSelectPreset: (presetId: CompressionPresetId) => void;
}

const PRESET_ORDER: CompressionPresetId[] = ['smaller-file', 'balanced', 'higher-quality'];

export function CompressionPresets({
  selectedPreset,
  disabled = false,
  onSelectPreset,
}: CompressionPresetsProps) {
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Compression preset</legend>
      <div className={styles.presetList} role="radiogroup" aria-label="Compression preset">
        {PRESET_ORDER.map((id) => {
          const preset = COMPRESSION_PRESETS[id];
          const isSelected = selectedPreset === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              className={`${styles.presetOption} ${isSelected ? styles.presetOptionSelected : ''}`}
              onClick={() => onSelectPreset(id)}
            >
              <span
                className={`${styles.presetRadio} ${isSelected ? styles.presetRadioSelected : ''}`}
                aria-hidden="true"
              />
              <span className={styles.presetCopy}>
                <span className={styles.presetName}>{preset.label}</span>
                <span className={styles.presetDesc}>{preset.description}</span>
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
