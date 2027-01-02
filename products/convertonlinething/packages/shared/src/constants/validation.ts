import {
  ACCEPTED_AUDIO_EXTENSIONS,
  ACCEPTED_VIDEO_EXTENSIONS,
  ALL_CANDIDATE_IMAGE_EXTENSIONS,
  CAMERA_RAW_EXTENSIONS,
  MAX_JOB_SIZE_BYTES,
} from "./media";

export interface ValidationResult {
  valid: boolean;
  error?: string;
  isRawCandidate?: boolean;
}

export function getExtension(filename: string): string {
  const dotIndex = filename.lastIndexOf(".");
  if (dotIndex <= 0 || dotIndex === filename.length - 1) return "";
  return filename.slice(dotIndex).toLowerCase();
}

export function validateAudioFilename(filename: string): ValidationResult {
  const ext = getExtension(filename);
  if (!(ACCEPTED_AUDIO_EXTENSIONS as readonly string[]).includes(ext)) {
    return {
      valid: false,
      error: "Only .mp3 audio files are supported for this tool.",
    };
  }
  return { valid: true };
}

export function validateVideoFilename(filename: string): ValidationResult {
  const ext = getExtension(filename);
  if (!(ACCEPTED_VIDEO_EXTENSIONS as readonly string[]).includes(ext)) {
    return {
      valid: false,
      error:
        "Unsupported video container. Use MP4, MOV, MKV, WebM, AVI, WMV, FLV or 3GP.",
    };
  }
  return { valid: true };
}

export function validateTrimRange(
  durationSeconds: number,
  trimStartSeconds?: number,
  trimEndSeconds?: number,
): ValidationResult {
  const start = trimStartSeconds ?? 0;
  const end = trimEndSeconds ?? durationSeconds;
  if (!Number.isFinite(start) || start < 0) {
    return { valid: false, error: "Trim start time cannot be negative." };
  }
  if (!Number.isFinite(end) || end > durationSeconds + 0.05) {
    return { valid: false, error: "Trim end time exceeds the video duration." };
  }
  if (end <= start) {
    return { valid: false, error: "Trim end time must be greater than start time." };
  }
  return { valid: true };
}

export function validateImageFilename(filename: string): ValidationResult {
  const ext = getExtension(filename);
  if (!(ALL_CANDIDATE_IMAGE_EXTENSIONS as readonly string[]).includes(ext)) {
    return {
      valid: false,
      error:
        "Unsupported image extension. Use JPG, PNG, GIF, BMP, WebP, TIFF, HEIC, PSD, or a supported camera RAW format.",
    };
  }
  const isRawCandidate = (CAMERA_RAW_EXTENSIONS as readonly string[]).includes(ext);
  return { valid: true, isRawCandidate };
}

export function validateCombinedSize(
  audioSize: number,
  imageSize: number,
  maxBytes: number = MAX_JOB_SIZE_BYTES,
): ValidationResult {
  if (audioSize <= 0) {
    return { valid: false, error: "The MP3 file appears to be empty." };
  }
  if (imageSize <= 0) {
    return { valid: false, error: "The image file appears to be empty." };
  }
  const total = audioSize + imageSize;
  if (total > maxBytes) {
    return {
      valid: false,
      error: `Combined input size (${formatBytes(total)}) exceeds the ${formatBytes(maxBytes)} limit per job.`,
    };
  }
  return { valid: true };
}

export function sanitizeFilename(name: string, fallback: string = "output"): string {
  const slashIdx = Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\"));
  const base = slashIdx >= 0 ? name.slice(slashIdx + 1) : name;
  let cleaned = base
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/\.{2,}/g, ".");
  while (cleaned.startsWith("-")) cleaned = cleaned.slice(1);
  while (cleaned.endsWith("-")) cleaned = cleaned.slice(0, -1);
  return cleaned.length > 0 ? cleaned.slice(0, 120) : fallback;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KiB", "MiB", "GiB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unitIndex]}`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function getAvailableFixedDurations(
  audioDurationSeconds: number,
  presets: readonly number[],
): number[] {
  return presets.filter((d) => d <= Math.floor(audioDurationSeconds));
}
