export const MAX_AUDIO_JOB_SIZE_BYTES = 200 * 1024 * 1024; // 200 MiB audio limit
export const MAX_VIDEO_JOB_SIZE_BYTES = 350 * 1024 * 1024; // 350 MiB video limit
export const MAX_JOB_SIZE_BYTES = MAX_AUDIO_JOB_SIZE_BYTES; // Default 200 MiB limit
export const JOB_OUTPUT_TTL_SECONDS = 3600; // 60 minutes

export const ACCEPTED_AUDIO_EXTENSIONS = [".mp3"] as const;

export const ACCEPTED_VIDEO_EXTENSIONS = [
  ".mp4",
  ".mov",
  ".mkv",
  ".webm",
  ".avi",
  ".wmv",
  ".flv",
  ".3gp",
] as const;

export const AUDIO_OUTPUT_FORMATS = ["mp3", "wav", "m4a", "flac", "ogg"] as const;
export type AudioOutputFormat = (typeof AUDIO_OUTPUT_FORMATS)[number];

export const AUDIO_BITRATES = ["96k", "128k", "160k", "192k", "224k", "256k", "320k"] as const;
export type AudioBitrate = (typeof AUDIO_BITRATES)[number];

export const AUDIO_SAMPLE_RATES = [22050, 32000, 44100, 48000] as const;

export const AUDIO_FORMAT_META: Record<
  AudioOutputFormat,
  {
    label: string;
    extension: string;
    mimeType: string;
    encoder: string;
    lossless: boolean;
    supportsBitrate: boolean;
    description: string;
  }
> = {
  mp3: {
    label: "MP3",
    extension: ".mp3",
    mimeType: "audio/mpeg",
    encoder: "libmp3lame",
    lossless: false,
    supportsBitrate: true,
    description: "Widely compatible lossy audio format for phones and players.",
  },
  wav: {
    label: "WAV",
    extension: ".wav",
    mimeType: "audio/wav",
    encoder: "pcm_s16le",
    lossless: true,
    supportsBitrate: false,
    description: "Uncompressed lossless audio (larger file; cannot restore lost quality from lossy sources).",
  },
  m4a: {
    label: "M4A / AAC",
    extension: ".m4a",
    mimeType: "audio/mp4",
    encoder: "aac",
    lossless: false,
    supportsBitrate: true,
    description: "Efficient lossy format supported across Apple, Android and web.",
  },
  flac: {
    label: "FLAC",
    extension: ".flac",
    mimeType: "audio/flac",
    encoder: "flac",
    lossless: true,
    supportsBitrate: false,
    description: "Compressed lossless audio (cannot restore lost quality from lossy sources).",
  },
  ogg: {
    label: "OGG / Opus",
    extension: ".ogg",
    mimeType: "audio/ogg",
    encoder: "libopus",
    lossless: false,
    supportsBitrate: true,
    description: "Modern low-bitrate lossy audio (enabled when libopus is installed).",
  },
};

export const ACCEPTED_IMAGE_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".bmp",
  ".webp",
  ".tif",
  ".tiff",
  ".heic",
  ".psd",
] as const;

export const CAMERA_RAW_EXTENSIONS = [
  ".cr2",
  ".cr3",
  ".nef",
  ".arw",
  ".dng",
  ".orf",
  ".rw2",
  ".raf",
  ".pef",
  ".srw",
] as const;

export const ALL_CANDIDATE_IMAGE_EXTENSIONS = [
  ...ACCEPTED_IMAGE_EXTENSIONS,
  ...CAMERA_RAW_EXTENSIONS,
] as const;

export const ACCEPTED_AUDIO_MIME_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/x-mp3",
] as const;

export const VIDEO_PRESETS = {
  "16:9": {
    id: "16:9",
    label: "16:9 Landscape",
    useCase: "YouTube & desktop video",
    width: 1920,
    height: 1080,
  },
  "9:16": {
    id: "9:16",
    label: "9:16 Vertical",
    useCase: "Reels, Shorts & vertical feeds",
    width: 1080,
    height: 1920,
  },
  "1:1": {
    id: "1:1",
    label: "1:1 Square",
    useCase: "Square social posts",
    width: 1080,
    height: 1080,
  },
} as const;

export type VideoPresetId = keyof typeof VIDEO_PRESETS;

export const FIXED_DURATION_SECONDS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60,
] as const;

export const EFFECT_TYPES = [
  "none",
  "zoom",
  "pan",
  "rotate",
  "blur",
  "pixelate",
  "fade",
] as const;

export type EffectType = (typeof EFFECT_TYPES)[number];

export const JOB_STAGES = [
  "file-selection",
  "validating",
  "uploading",
  "preparing",
  "processing",
  "finalizing",
  "completed",
  "failed",
  "cancelled",
] as const;

export type JobStage = (typeof JOB_STAGES)[number];
