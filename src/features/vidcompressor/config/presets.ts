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

const VALID_RESOLUTION_SET = new Set<string>(['original', '1080p', '720p', '480p']);

export function isValidResolutionChoice(value: unknown): value is ResolutionChoice {
  return typeof value === 'string' && VALID_RESOLUTION_SET.has(value);
}

const SHORT_SIDE_BOUNDS: Record<Exclude<ResolutionChoice, 'original'>, { label: string; short: number; long: number }> = {
  '1080p': { label: '1080p', short: 1080, long: 1920 },
  '720p': { label: '720p', short: 720, long: 1280 },
  '480p': { label: '480p', short: 480, long: 854 },
};

export function getResolutionBounds(
  sourceWidth: number,
  sourceHeight: number,
  choice: Exclude<ResolutionChoice, 'original'>,
): { label: string; maxWidth: number; maxHeight: number } {
  const b = SHORT_SIDE_BOUNDS[choice];
  if (sourceWidth > sourceHeight) {
    return { label: b.label, maxWidth: b.long, maxHeight: b.short };
  }
  if (sourceHeight > sourceWidth) {
    return { label: b.label, maxWidth: b.short, maxHeight: b.long };
  }
  return { label: b.label, maxWidth: b.short, maxHeight: b.short };
}

export function getValidResolutionChoices(sourceWidth: number, sourceHeight: number): ResolutionOption[] {
  const hasValidDims =
    Number.isFinite(sourceWidth) && sourceWidth > 0 && Number.isFinite(sourceHeight) && sourceHeight > 0;

  if (!hasValidDims) {
    return [
      { id: 'original', label: 'Original', maxWidth: null, maxHeight: null, valid: true },
      { id: '1080p', label: '1080p', maxWidth: 1920, maxHeight: 1080, valid: false, reason: 'Source dimensions unavailable' },
      { id: '720p', label: '720p', maxWidth: 1280, maxHeight: 720, valid: false, reason: 'Source dimensions unavailable' },
      { id: '480p', label: '480p', maxWidth: 854, maxHeight: 480, valid: false, reason: 'Source dimensions unavailable' },
    ];
  }

  const options: ResolutionOption[] = [
    {
      id: 'original',
      label: `Original (${sourceWidth} × ${sourceHeight})`,
      maxWidth: null,
      maxHeight: null,
      valid: true,
    },
  ];

  for (const id of ['1080p', '720p', '480p'] as const) {
    const bound = getResolutionBounds(sourceWidth, sourceHeight, id);
    const scale = Math.min(bound.maxWidth / sourceWidth, bound.maxHeight / sourceHeight);
    const wouldUpscale = scale > 1;
    options.push({
      id,
      label: bound.label,
      maxWidth: bound.maxWidth,
      maxHeight: bound.maxHeight,
      valid: !wouldUpscale,
      reason: wouldUpscale
        ? `Source (${sourceWidth} × ${sourceHeight}) is smaller than ${bound.label} (${bound.maxWidth} × ${bound.maxHeight})`
        : undefined,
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
    const b720 = getResolutionBounds(sourceWidth, sourceHeight, '720p');
    return sourceWidth > b720.maxWidth || sourceHeight > b720.maxHeight ? '720p' : 'original';
  }
  const b1080 = getResolutionBounds(sourceWidth, sourceHeight, '1080p');
  return sourceWidth > b1080.maxWidth || sourceHeight > b1080.maxHeight ? '1080p' : 'original';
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
  if (resolutionChoice && resolutionChoice in SHORT_SIDE_BOUNDS) {
    const bound = getResolutionBounds(sourceWidth, sourceHeight, resolutionChoice);
    return computeTargetDimensions(sourceWidth, sourceHeight, bound.maxWidth, bound.maxHeight);
  }
  const preset = COMPRESSION_PRESETS[presetId];
  if (!preset.maxWidth || !preset.maxHeight) {
    const w = even(sourceWidth);
    const h = even(sourceHeight);
    return { width: w, height: h, scaled: w !== sourceWidth || h !== sourceHeight };
  }
  const shortBound = preset.id === 'smaller-file' ? '720p' : '1080p';
  const bound = getResolutionBounds(sourceWidth, sourceHeight, shortBound);
  return computeTargetDimensions(sourceWidth, sourceHeight, bound.maxWidth, bound.maxHeight);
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

/**
 * Maximum supported input video size when direct-to-disk StreamTarget streaming
 * is available (1 GiB = 1,073,741,824 bytes).
 */
export const MAX_VIDEO_INPUT_BYTES = 1_073_741_824;

/**
 * Bounded write chunk size for Mediabunny StreamTarget chunked mode (8 MiB).
 * Keeps peak in-RAM write buffering bounded while reducing small random-access disk writes.
 */
export const STREAM_TARGET_CHUNK_BYTES = 8 * 1024 * 1024;

export function getMaxInputBytes(supportsDirectDiskStreaming: boolean): number {
  return supportsDirectDiskStreaming ? MAX_VIDEO_INPUT_BYTES : MAX_IN_MEMORY_OUTPUT_BYTES;
}

export const COMPRESSION_PRESETS: Record<CompressionPresetId, CompressionPreset> = {
  'smaller-file': {
    id: 'smaller-file',
    label: 'Smaller File',
    description: 'Prioritizes reducing file size with lower bitrate settings.',
    videoQuality: QUALITY_LOW,
    audioQuality: QUALITY_LOW,
    maxWidth: 1280,
    maxHeight: 720,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    description: 'Balances visual quality and file size with moderate bitrate settings.',
    videoQuality: QUALITY_MEDIUM,
    audioQuality: QUALITY_MEDIUM,
    maxWidth: 1920,
    maxHeight: 1080,
  },
  'higher-quality': {
    id: 'higher-quality',
    label: 'Higher Quality',
    description: 'Prioritizes visual quality with higher bitrate settings.',
    videoQuality: QUALITY_HIGH,
    audioQuality: QUALITY_HIGH,
    maxWidth: null,
    maxHeight: null,
  },
};

/**
 * Computes target dimensions preserving aspect ratio without ever upscaling.
 * Rounds down to even integers for YUV 4:2:0 encoder compatibility.
 */
export function computeTargetDimensions(
  sourceWidth: number,
  sourceHeight: number,
  maxWidth: number | null,
  maxHeight: number | null,
): { width: number; height: number; scaled: boolean } {
  const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
  if (!maxWidth || !maxHeight) {
    const w = even(sourceWidth);
    const h = even(sourceHeight);
    return { width: w, height: h, scaled: w !== sourceWidth || h !== sourceHeight };
  }
  const scale = Math.min(1, maxWidth / sourceWidth, maxHeight / sourceHeight);
  if (scale >= 1) {
    const w = even(sourceWidth);
    const h = even(sourceHeight);
    return { width: w, height: h, scaled: w !== sourceWidth || h !== sourceHeight };
  }
  return {
    width: Math.min(even(sourceWidth), even(sourceWidth * scale)),
    height: Math.min(even(sourceHeight), even(sourceHeight * scale)),
    scaled: true,
  };
}
