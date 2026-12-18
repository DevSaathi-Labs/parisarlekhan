import { QUALITY_HIGH, QUALITY_LOW, QUALITY_MEDIUM, type Quality } from 'mediabunny';

export type CompressionPresetId = 'smaller-file' | 'balanced' | 'higher-quality';
export type ResolutionChoice = 'original' | '1080p' | '720p' | '480p';

export interface ResolutionOption {
  id: ResolutionChoice;
  label: string;
  maxWidth: number | null;
  maxHeight: number | null;
  valid: boolean;
  reason?: string;
}

const RESOLUTION_BOUNDS: Record<Exclude<ResolutionChoice, 'original'>, { label: string; maxWidth: number; maxHeight: number }> = {
  '1080p': { label: '1080p', maxWidth: 1920, maxHeight: 1080 },
  '720p': { label: '720p', maxWidth: 1280, maxHeight: 720 },
  '480p': { label: '480p', maxWidth: 854, maxHeight: 480 },
};

export function getValidResolutionChoices(sourceWidth: number, sourceHeight: number): ResolutionOption[] {
  const options: ResolutionOption[] = [
    { id: 'original', label: `Original (${sourceWidth}×${sourceHeight})`, maxWidth: null, maxHeight: null, valid: true },
  ];
  for (const id of ['1080p', '720p', '480p'] as const) {
    const bound = RESOLUTION_BOUNDS[id];
    const wouldUpscale = sourceWidth < bound.maxWidth && sourceHeight < bound.maxHeight;
    options.push({
      id,
      label: bound.label,
      maxWidth: bound.maxWidth,
      maxHeight: bound.maxHeight,
      valid: !wouldUpscale,
      reason: wouldUpscale ? `Source (${sourceWidth}×${sourceHeight}) is smaller than ${bound.label}` : undefined,
    });
  }
  return options;
}

export function getPresetDefaultResolution(
  presetId: CompressionPresetId,
  sourceWidth: number,
  sourceHeight: number,
): ResolutionChoice {
  const preset = COMPRESSION_PRESETS[presetId];
  if (!preset.maxWidth || !preset.maxHeight) return 'original';
  if (preset.id === 'smaller-file') {
    return sourceWidth > 1280 || sourceHeight > 720 ? '720p' : 'original';
  }
  return sourceWidth > 1920 || sourceHeight > 1080 ? '1080p' : 'original';
}

export function resolveTargetDimensions(
  sourceWidth: number,
  sourceHeight: number,
  presetId: CompressionPresetId,
  resolutionChoice?: ResolutionChoice,
): { width: number; height: number; scaled: boolean } {
  const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
  if (resolutionChoice === 'original') {
    const w = even(sourceWidth);
    const h = even(sourceHeight);
    return { width: w, height: h, scaled: w !== sourceWidth || h !== sourceHeight };
  }
  if (resolutionChoice && resolutionChoice in RESOLUTION_BOUNDS) {
    const bound = RESOLUTION_BOUNDS[resolutionChoice];
    return computeTargetDimensions(sourceWidth, sourceHeight, bound.maxWidth, bound.maxHeight);
  }
  const preset = COMPRESSION_PRESETS[presetId];
  return computeTargetDimensions(sourceWidth, sourceHeight, preset.maxWidth, preset.maxHeight);
}

export interface CompressionPreset {
  id: CompressionPresetId;
  label: string;
  description: string;
  videoQuality: Quality;
  audioQuality: Quality;
  maxWidth: number | null;
  maxHeight: number | null;
}

/**
 * Conservative in-memory output ceiling when StreamTarget direct-to-disk
 * FileSystemWritableFileStream is unavailable (250 MiB).
 */
export const MAX_IN_MEMORY_OUTPUT_BYTES = 250 * 1024 * 1024;

export const COMPRESSION_PRESETS: Record<CompressionPresetId, CompressionPreset> = {
  'smaller-file': {
    id: 'smaller-file',
    label: 'Smaller File',
    description: 'Prioritizes reducing file size; caps resolution to 720p when larger.',
    videoQuality: QUALITY_LOW,
    audioQuality: QUALITY_LOW,
    maxWidth: 1280,
    maxHeight: 720,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    description: 'Balances visual quality and file size; caps resolution to 1080p when larger.',
    videoQuality: QUALITY_MEDIUM,
    audioQuality: QUALITY_MEDIUM,
    maxWidth: 1920,
    maxHeight: 1080,
  },
  'higher-quality': {
    id: 'higher-quality',
    label: 'Higher Quality',
    description: 'Prioritizes visual quality and keeps original resolution.',
    videoQuality: QUALITY_HIGH,
    audioQuality: QUALITY_HIGH,
    maxWidth: null,
    maxHeight: null,
  },
};

/**
 * Computes target dimensions preserving aspect ratio without ever upscaling.
 * Rounds to even integers for YUV 4:2:0 encoder compatibility.
 */
export function computeTargetDimensions(
  sourceWidth: number,
  sourceHeight: number,
  maxWidth: number | null,
  maxHeight: number | null,
): { width: number; height: number; scaled: boolean } {
  if (!maxWidth || !maxHeight) {
    return { width: sourceWidth, height: sourceHeight, scaled: false };
  }
  const scale = Math.min(1, maxWidth / sourceWidth, maxHeight / sourceHeight);
  if (scale >= 1) {
    return { width: sourceWidth, height: sourceHeight, scaled: false };
  }
  const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
  return {
    width: even(sourceWidth * scale),
    height: even(sourceHeight * scale),
    scaled: true,
  };
}
