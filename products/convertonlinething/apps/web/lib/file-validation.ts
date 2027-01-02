import {
  formatBytes,
  MAX_JOB_SIZE_BYTES,
  validateAudioFilename,
  validateCombinedSize,
  validateImageFilename,
  validateVideoFilename,
  type ValidationResult,
} from "@convertonlinething/shared";

export { formatBytes, MAX_JOB_SIZE_BYTES };

export function validateAudioSelection(file: File): ValidationResult {
  const extCheck = validateAudioFilename(file.name);
  if (!extCheck.valid) return extCheck;
  if (file.size <= 0) {
    return { valid: false, error: "The selected MP3 file is empty." };
  }
  if (file.size > MAX_JOB_SIZE_BYTES) {
    return {
      valid: false,
      error: `This file (${formatBytes(file.size)}) exceeds the ${formatBytes(MAX_JOB_SIZE_BYTES)} limit.`,
    };
  }
  return { valid: true };
}

export function validateImageSelection(file: File): ValidationResult {
  const extCheck = validateImageFilename(file.name);
  if (!extCheck.valid) return extCheck;
  if (file.size <= 0) {
    return { valid: false, error: "The selected image file is empty." };
  }
  if (file.size > MAX_JOB_SIZE_BYTES) {
    return {
      valid: false,
      error: `This file (${formatBytes(file.size)}) exceeds the ${formatBytes(MAX_JOB_SIZE_BYTES)} limit.`,
    };
  }
  return extCheck;
}

export function validateVideoSelection(file: File): ValidationResult {
  const extCheck = validateVideoFilename(file.name);
  if (!extCheck.valid) return extCheck;
  if (file.size <= 0) {
    return { valid: false, error: "The selected video file is empty." };
  }
  if (file.size > MAX_JOB_SIZE_BYTES) {
    return {
      valid: false,
      error: `This file (${formatBytes(file.size)}) exceeds the ${formatBytes(MAX_JOB_SIZE_BYTES)} limit.`,
    };
  }
  return { valid: true };
}

export function validatePairSize(audio: File | null, image: File | null): ValidationResult {
  if (!audio || !image) return { valid: true };
  return validateCombinedSize(audio.size, image.size, MAX_JOB_SIZE_BYTES);
}
