export type VidCompressorErrorCode =
  | 'UNSUPPORTED_BROWSER'
  | 'UNSUPPORTED_VIDEO_CODEC'
  | 'UNSUPPORTED_AUDIO_CODEC'
  | 'INVALID_VIDEO_FILE'
  | 'CORRUPTED_VIDEO'
  | 'UNSUPPORTED_HDR'
  | 'UNSUPPORTED_BIT_DEPTH'
  | 'WORKER_INITIALIZATION_FAILED'
  | 'FILE_INSPECTION_FAILED'
  | 'CONVERSION_CANCELED'
  | 'CONVERSION_FAILED'
  | 'CONVERSION_INVALID_TRACKS'
  | 'FILE_TOO_LARGE_FOR_MEMORY'
  | 'FILE_TOO_LARGE'
  | 'INVALID_RESOLUTION'
  | 'DISK_WRITE_FAILED'
  | 'FILE_DESTINATION_UNAVAILABLE'
  | 'JOB_ALREADY_RUNNING';

export class VidCompressorError extends Error {
  readonly code: VidCompressorErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(
    code: VidCompressorErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'VidCompressorError';
    this.code = code;
    this.details = details;
  }
}

export function isVidCompressorError(err: unknown): err is VidCompressorError {
  return err instanceof VidCompressorError;
}

export function sanitizeErrorMessage(raw: string, fallback: string): string {
  const firstLine = raw.split(/\r?\n/)[0]?.trim() || '';
  if (!firstLine || /\bat\s+\S+\s*\(/.test(firstLine) || firstLine.length > 260) {
    return fallback;
  }
  return firstLine;
}

export function toVidCompressorError(
  err: unknown,
  fallbackCode: VidCompressorErrorCode = 'CONVERSION_FAILED',
  fallbackMessage = 'Video processing failed.',
): VidCompressorError {
  if (err instanceof VidCompressorError) return err;
  if (err instanceof Error) {
    return new VidCompressorError(fallbackCode, sanitizeErrorMessage(err.message, fallbackMessage));
  }
  return new VidCompressorError(fallbackCode, fallbackMessage);
}

const NEXT_STEP_BY_CODE: Record<VidCompressorErrorCode, string> = {
  UNSUPPORTED_BROWSER:
    'Open VidCompressor in a recent desktop or Android Chromium browser (Chrome or Edge) or Safari 16.4+ over HTTPS.',
  UNSUPPORTED_VIDEO_CODEC:
    'Try switching the output format (MP4 vs. WebM) if available, or test in Chrome/Edge where this codec is supported.',
  UNSUPPORTED_AUDIO_CODEC:
    'Try switching the output format (MP4 vs. WebM) or use a file with AAC or Opus audio.',
  INVALID_VIDEO_FILE:
    'Choose a valid MP4, MOV, WebM, or MKV video file.',
  CORRUPTED_VIDEO:
    'Verify the video plays normally on your device, or choose a different file.',
  UNSUPPORTED_HDR:
    'SDR (8-bit) videos are supported cleanly. Convert HDR footage to 8-bit SDR first to avoid washed-out colors.',
  UNSUPPORTED_BIT_DEPTH:
    'Export or select an 8-bit SDR video file, as 10-bit/12-bit encoding is not guaranteed in this browser.',
  WORKER_INITIALIZATION_FAILED:
    'Choose another video or reload the page to restart the background worker.',
  FILE_INSPECTION_FAILED:
    'Try another video file or check that the file is not incomplete or damaged.',
  CONVERSION_CANCELED:
    'Adjust your preset or resolution and click Compress video again, or choose another video.',
  CONVERSION_FAILED:
    'Try selecting a lower resolution or switching output format, then run compression again.',
  CONVERSION_INVALID_TRACKS:
    'Try switching the output format (MP4 or WebM) so all audio and video tracks are compatible.',
  FILE_TOO_LARGE_FOR_MEMORY:
    'Use a Chromium browser with direct file-write support, or choose a smaller video clip.',
  FILE_TOO_LARGE:
    'Choose a smaller video file or trim the clip before compressing.',
  INVALID_RESOLUTION:
    'Select Original or another valid output resolution that does not exceed your source dimensions.',
  DISK_WRITE_FAILED:
    'Check available disk space and write permissions on the selected folder, then try again.',
  FILE_DESTINATION_UNAVAILABLE:
    'Choose a writable output file location when prompted, then start compression again.',
  JOB_ALREADY_RUNNING:
    'Wait for the current compression to finish or click Cancel compression first.',
};

export function getErrorNextStep(code?: VidCompressorErrorCode | null): string {
  if (!code) return 'Choose another video or try a different preset.';
  return NEXT_STEP_BY_CODE[code] || 'Choose another video or try a different preset.';
}
