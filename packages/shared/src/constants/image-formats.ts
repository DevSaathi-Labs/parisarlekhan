import { z } from "zod";
import { hexColorSchema } from "../schemas/jobs";

export const IMAGE_RESOURCE_LIMITS = {
  maxDimension: 12_000,
  maxPixels: 128_000_000, // 128 MP decompression-bomb limit
  maxFrames: 500,
  memoryLimit: "256MiB",
  mapLimit: "512MiB",
  diskLimit: "512MiB",
  timeLimitSeconds: 60,
} as const;

export const CORE_IMAGE_FORMATS = ["JPEG", "BMP", "PNG", "TIFF", "WEBP", "GIF"] as const;
export type CoreImageFormat = (typeof CORE_IMAGE_FORMATS)[number];

export interface ImageFormatMeta {
  id: CoreImageFormat;
  extensions: string[];
  mimeType: string;
  supportsAlpha: boolean;
  supportsAnimation: boolean;
  supportsMultiPage: boolean;
  bitDepthNote: string;
  lossy: boolean | "both";
  metadataNote: string;
}

export const IMAGE_FORMAT_META: Record<CoreImageFormat, ImageFormatMeta> = {
  JPEG: {
    id: "JPEG",
    extensions: [".jpg", ".jpeg"],
    mimeType: "image/jpeg",
    supportsAlpha: false,
    supportsAnimation: false,
    supportsMultiPage: false,
    bitDepthNote: "8-bit per channel",
    lossy: true,
    metadataNote: "Supports EXIF, IPTC, XMP and ICC profiles. Transparency must be flattened onto a matte color.",
  },
  BMP: {
    id: "BMP",
    extensions: [".bmp"],
    mimeType: "image/bmp",
    supportsAlpha: false,
    supportsAnimation: false,
    supportsMultiPage: false,
    bitDepthNote: "8-bit RGB uncompressed",
    lossy: false,
    metadataNote: "Minimal metadata support; ICC/EXIF generally not retained.",
  },
  PNG: {
    id: "PNG",
    extensions: [".png"],
    mimeType: "image/png",
    supportsAlpha: true,
    supportsAnimation: false,
    supportsMultiPage: false,
    bitDepthNote: "8-bit or 16-bit RGBA",
    lossy: false,
    metadataNote: "Supports ICC profiles and text chunks; limited EXIF.",
  },
  TIFF: {
    id: "TIFF",
    extensions: [".tif", ".tiff"],
    mimeType: "image/tiff",
    supportsAlpha: true,
    supportsAnimation: false,
    supportsMultiPage: true,
    bitDepthNote: "8-bit, 16-bit or 32-bit float",
    lossy: "both",
    metadataNote: "Supports EXIF, IPTC, XMP, ICC profiles and multi-page containers.",
  },
  WEBP: {
    id: "WEBP",
    extensions: [".webp"],
    mimeType: "image/webp",
    supportsAlpha: true,
    supportsAnimation: true,
    supportsMultiPage: false,
    bitDepthNote: "8-bit RGBA",
    lossy: "both",
    metadataNote: "Supports alpha, animation, EXIF, XMP and ICC profiles (build-dependent).",
  },
  GIF: {
    id: "GIF",
    extensions: [".gif"],
    mimeType: "image/gif",
    supportsAlpha: true, // 1-bit binary transparency
    supportsAnimation: true,
    supportsMultiPage: false,
    bitDepthNote: "8-bit indexed (256 colors)",
    lossy: false,
    metadataNote: "Binary transparency only; limited metadata; animates via frame sequence.",
  },
};

export const imageMetadataPolicySchema = z.object({
  orientation: z.enum(["auto-orient", "preserve"]).default("auto-orient"),
  colorProfile: z.enum(["preserve", "srgb"]).default("preserve"),
  metadata: z.enum(["preserve", "strip"]).default("preserve"),
  alpha: z.enum(["preserve", "flatten"]).default("preserve"),
  matteColor: hexColorSchema.default("#FFFFFF"),
});

export type ImageMetadataPolicy = z.infer<typeof imageMetadataPolicySchema>;

const FORBIDDEN_PROTOCOL_PATTERN = /^(https?|ftp|file|data|mvg|msl|svg|ephemeral|url|label|caption|text):/i;

export function assertSafeLocalImagePath(inputPath: string): void {
  if (!inputPath || inputPath.includes("\0")) {
    throw new Error("Invalid image path.");
  }
  const trimmed = inputPath.trim();
  if (FORBIDDEN_PROTOCOL_PATTERN.test(trimmed)) {
    throw new Error("URLs and ImageMagick protocol handlers are not allowed as input.");
  }
}

export function formatSupportsAlpha(format: string): boolean {
  const key = format.toUpperCase().replace("JPG", "JPEG") as CoreImageFormat;
  return IMAGE_FORMAT_META[key]?.supportsAlpha ?? false;
}

export const BLUR_OUTPUT_FORMATS = ["png", "webp", "jpeg", "tiff", "bmp", "gif"] as const;
export type BlurOutputFormat = (typeof BLUR_OUTPUT_FORMATS)[number];

export const BLUR_STRENGTH_MIN = 0.5;
export const BLUR_STRENGTH_MAX = 25;
export const BLUR_STRENGTH_DEFAULT = 4;

/** Documented UI-preset-to-Gaussian-sigma mapping (in pixels). */
export const BLUR_STRENGTH_PRESETS = {
  subtle: 2,
  medium: 6,
  strong: 14,
} as const;

export const blurImageOptionsSchema = z.object({
  /** Gaussian blur sigma (bounded server-side). */
  strength: z.number().min(BLUR_STRENGTH_MIN).max(BLUR_STRENGTH_MAX).default(BLUR_STRENGTH_DEFAULT),
  outputFormat: z.enum(BLUR_OUTPUT_FORMATS).optional(),
  matteColor: hexColorSchema.default("#FFFFFF"),
  stripMetadata: z.boolean().default(false),
  outputFilename: z.string().max(120).optional(),
});

export type BlurImageOptions = z.infer<typeof blurImageOptionsSchema>;

export const BRIGHTNESS_MIN = -50;
export const BRIGHTNESS_MAX = 50;
export const BRIGHTNESS_DEFAULT = 0;

export const CONTRAST_MIN = -50;
export const CONTRAST_MAX = 50;
export const CONTRAST_DEFAULT = 0;

export const brightenImageOptionsSchema = z.object({
  /** ImageMagick -brightness-contrast brightness adjustment (-50 to +50, 0 neutral). */
  brightness: z.number().min(BRIGHTNESS_MIN).max(BRIGHTNESS_MAX).default(BRIGHTNESS_DEFAULT),
  /** Optional ImageMagick -brightness-contrast contrast adjustment (-50 to +50, 0 neutral). */
  contrast: z.number().min(CONTRAST_MIN).max(CONTRAST_MAX).default(CONTRAST_DEFAULT),
  outputFormat: z.enum(BLUR_OUTPUT_FORMATS).optional(),
  matteColor: hexColorSchema.default("#FFFFFF"),
  stripMetadata: z.boolean().default(false),
  outputFilename: z.string().max(120).optional(),
});

export type BrightenImageOptions = z.infer<typeof brightenImageOptionsSchema>;

export const cropImageOptionsSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  width: z.number().int().min(1),
  height: z.number().int().min(1),
  outputFormat: z.enum(BLUR_OUTPUT_FORMATS).optional(),
  matteColor: hexColorSchema.default("#FFFFFF"),
  stripMetadata: z.boolean().default(false),
  outputFilename: z.string().max(120).optional(),
});

export type CropImageOptions = z.infer<typeof cropImageOptionsSchema>;

export function validateCropBounds(
  rect: { x: number; y: number; width: number; height: number },
  imageWidth: number,
  imageHeight: number,
): { valid: boolean; error?: string } {
  if (rect.width <= 0 || rect.height <= 0) {
    return { valid: false, error: "Crop width and height must be at least 1 pixel." };
  }
  if (rect.x < 0 || rect.y < 0) {
    return { valid: false, error: "Crop origin cannot be negative." };
  }
  if (rect.x + rect.width > imageWidth || rect.y + rect.height > imageHeight) {
    return {
      valid: false,
      error: `Crop rectangle (${rect.width}×${rect.height} at ${rect.x},${rect.y}) exceeds image bounds (${imageWidth}×${imageHeight}).`,
    };
  }
  return { valid: true };
}

export const RESIZE_MODES = ["fit", "cover", "stretch"] as const;
export type ResizeMode = (typeof RESIZE_MODES)[number];

export const resizeImageOptionsSchema = z.object({
  width: z.number().int().min(1).max(IMAGE_RESOURCE_LIMITS.maxDimension),
  height: z.number().int().min(1).max(IMAGE_RESOURCE_LIMITS.maxDimension),
  fitMode: z.enum(RESIZE_MODES).default("fit"),
  outputFormat: z.enum(BLUR_OUTPUT_FORMATS).optional(),
  matteColor: hexColorSchema.default("#FFFFFF"),
  stripMetadata: z.boolean().default(false),
  outputFilename: z.string().max(120).optional(),
});

export type ResizeImageOptions = z.infer<typeof resizeImageOptionsSchema>;

export function calculateFitDimensions(
  srcW: number,
  srcH: number,
  maxW: number,
  maxH: number,
): { width: number; height: number } {
  const scale = Math.min(maxW / srcW, maxH / srcH);
  return {
    width: Math.max(1, Math.round(srcW * scale)),
    height: Math.max(1, Math.round(srcH * scale)),
  };
}

export const rotateImageOptionsSchema = z.object({
  angle: z.number().min(-360).max(360).default(0),
  flipHorizontal: z.boolean().default(false),
  flipVertical: z.boolean().default(false),
  transparentBackground: z.boolean().default(true),
  backgroundColor: hexColorSchema.default("#FFFFFF"),
  outputFormat: z.enum(BLUR_OUTPUT_FORMATS).optional(),
  stripMetadata: z.boolean().default(false),
  outputFilename: z.string().max(120).optional(),
});

export type RotateImageOptions = z.infer<typeof rotateImageOptionsSchema>;

export const WATERMARK_POSITIONS = [
  "top-left",
  "top-center",
  "top-right",
  "center",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;
export type WatermarkPosition = (typeof WATERMARK_POSITIONS)[number];

export const WATERMARK_FONTS = [
  "DejaVu-Sans",
  "Liberation-Sans",
  "Arial",
  "Helvetica",
  "sans-serif",
] as const;
export type WatermarkFont = (typeof WATERMARK_FONTS)[number];

export const watermarkImageOptionsSchema = z.object({
  type: z.enum(["text", "logo"]).default("text"),
  text: z.string().max(120).default("convertonlinething"),
  font: z.enum(WATERMARK_FONTS).default("sans-serif"),
  fontSizePercent: z.number().min(2).max(15).default(5),
  textColor: hexColorSchema.default("#FFFFFF"),
  logoScalePercent: z.number().min(5).max(60).default(20),
  opacity: z.number().min(0.05).max(1).default(0.75),
  position: z.enum(WATERMARK_POSITIONS).default("bottom-right"),
  marginPercent: z.number().min(0).max(20).default(3),
  outputFormat: z.enum(BLUR_OUTPUT_FORMATS).optional(),
  matteColor: hexColorSchema.default("#FFFFFF"),
  stripMetadata: z.boolean().default(false),
  outputFilename: z.string().max(120).optional(),
});

export type WatermarkImageOptions = z.infer<typeof watermarkImageOptionsSchema>;

export const MERGE_IMAGES_MIN_COUNT = 2;
export const MERGE_IMAGES_MAX_COUNT = 20;
export const MERGE_LAYOUTS = ["horizontal", "vertical", "grid"] as const;
export type MergeLayout = (typeof MERGE_LAYOUTS)[number];

export const mergeImagesOptionsSchema = z.object({
  layout: z.enum(MERGE_LAYOUTS).default("horizontal"),
  columns: z.number().int().min(1).max(6).optional(),
  gapPx: z.number().int().min(0).max(100).default(12),
  paddingPx: z.number().int().min(0).max(200).default(16),
  backgroundColor: hexColorSchema.default("#FFFFFF"),
  transparentBackground: z.boolean().default(false),
  outputFormat: z.enum(BLUR_OUTPUT_FORMATS).default("png"),
  stripMetadata: z.boolean().default(false),
  outputFilename: z.string().max(120).optional(),
});

export type MergeImagesOptions = z.infer<typeof mergeImagesOptionsSchema>;

export const compressImageOptionsSchema = z.object({
  outputFormat: z.enum(BLUR_OUTPUT_FORMATS).optional(),
  quality: z.number().int().min(10).max(100).default(78),
  webpLossless: z.boolean().default(false),
  jpegChroma420: z.boolean().default(true),
  pngQuantize: z.boolean().default(false),
  pngColors: z.number().int().min(16).max(256).default(256),
  maxDimension: z.number().int().min(64).max(IMAGE_RESOURCE_LIMITS.maxDimension).optional(),
  matteColor: hexColorSchema.default("#FFFFFF"),
  stripMetadata: z.boolean().default(false),
  outputFilename: z.string().max(120).optional(),
});

export type CompressImageOptions = z.infer<typeof compressImageOptionsSchema>;

export const convertImageOptionsSchema = z.object({
  targetFormat: z.enum(BLUR_OUTPUT_FORMATS),
  quality: z.number().int().min(10).max(100).default(90),
  frameIndex: z.number().int().min(0).max(IMAGE_RESOURCE_LIMITS.maxFrames - 1).default(0),
  matteColor: hexColorSchema.default("#FFFFFF"),
  stripMetadata: z.boolean().default(false),
  outputFilename: z.string().max(120).optional(),
});

export type ConvertImageOptions = z.infer<typeof convertImageOptionsSchema>;

export const BACKGROUND_MODES = ["color", "transparent", "image"] as const;
export type BackgroundMode = (typeof BACKGROUND_MODES)[number];

export const CHANGE_BG_OUTPUT_FORMATS = ["png", "webp", "jpeg"] as const;
export type ChangeBgOutputFormat = (typeof CHANGE_BG_OUTPUT_FORMATS)[number];

export const changeBackgroundOptionsSchema = z.object({
  backgroundMode: z.enum(BACKGROUND_MODES).default("color"),
  backgroundColor: hexColorSchema.default("#FFFFFF"),
  /** Edge feather/smoothing sigma in pixels (0–8). */
  edgeFeather: z.number().min(0).max(8).default(1),
  /** Background image scale when backgroundMode === "image" (100–250%). */
  bgScalePercent: z.number().min(100).max(250).default(100),
  /** Subject scale relative to original canvas (50–150%). */
  subjectScalePercent: z.number().min(50).max(150).default(100),
  /** Subject horizontal/vertical offset as percentage of canvas (-40 to +40). */
  subjectOffsetX: z.number().min(-40).max(40).default(0),
  subjectOffsetY: z.number().min(-40).max(40).default(0),
  outputFormat: z.enum(CHANGE_BG_OUTPUT_FORMATS).default("png"),
  stripMetadata: z.boolean().default(false),
  outputFilename: z.string().max(120).optional(),
});

export type ChangeBackgroundOptions = z.infer<typeof changeBackgroundOptionsSchema>;

export const REMOVE_BG_OUTPUT_FORMATS = ["png", "webp"] as const;
export type RemoveBgOutputFormat = (typeof REMOVE_BG_OUTPUT_FORMATS)[number];

export const removeBackgroundOptionsSchema = z.object({
  /** Edge feather/smoothing sigma in pixels (0–8). */
  edgeFeather: z.number().min(0).max(8).default(1),
  outputFormat: z.enum(REMOVE_BG_OUTPUT_FORMATS).default("png"),
  stripMetadata: z.boolean().default(false),
  outputFilename: z.string().max(120).optional(),
});

export type RemoveBackgroundOptions = z.infer<typeof removeBackgroundOptionsSchema>;

export const EXTRACT_FRAME_OUTPUT_FORMATS = ["png", "jpeg", "webp"] as const;
export type ExtractFrameOutputFormat = (typeof EXTRACT_FRAME_OUTPUT_FORMATS)[number];

export const EXTRACT_FRAME_MODES = ["single", "interval"] as const;
export type ExtractFrameMode = (typeof EXTRACT_FRAME_MODES)[number];

export const EXTRACT_FRAME_MAX_COUNT = 60;

export const extractFromVideoOptionsSchema = z.object({
  mode: z.enum(EXTRACT_FRAME_MODES).default("single"),
  /** Target timestamp in seconds for single-frame mode. */
  timestampSeconds: z.number().min(0).default(0),
  /** Seconds between extracted frames for interval mode. */
  intervalSeconds: z.number().min(0.25).max(3600).default(2),
  /** Maximum number of frames to extract in interval mode (1–60). */
  maxFrames: z.number().int().min(1).max(EXTRACT_FRAME_MAX_COUNT).default(12),
  outputFormat: z.enum(EXTRACT_FRAME_OUTPUT_FORMATS).default("png"),
  /** Lossy encoder quality for JPEG/WebP (10–100). */
  quality: z.number().int().min(10).max(100).default(90),
  outputFilename: z.string().max(120).optional(),
});

export type ExtractFromVideoOptions = z.infer<typeof extractFromVideoOptionsSchema>;

export const IMAGE_TO_VIDEO_ASPECT_RATIOS = ["16:9", "9:16", "1:1"] as const;
export type ImageToVideoAspectRatio = (typeof IMAGE_TO_VIDEO_ASPECT_RATIOS)[number];

export const IMAGE_TO_VIDEO_RESOLUTIONS = ["720p", "1080p"] as const;
export type ImageToVideoResolution = (typeof IMAGE_TO_VIDEO_RESOLUTIONS)[number];

export const IMAGE_TO_VIDEO_FIT_MODES = ["fit", "fill"] as const;
export type ImageToVideoFitMode = (typeof IMAGE_TO_VIDEO_FIT_MODES)[number];

export const IMAGE_TO_VIDEO_MOTIONS = [
  "static",
  "zoom-in",
  "zoom-out",
  "pan-left",
  "pan-right",
  "pan-up",
  "pan-down",
] as const;
export type ImageToVideoMotion = (typeof IMAGE_TO_VIDEO_MOTIONS)[number];

export const IMAGE_TO_VIDEO_FPS = [24, 30, 60] as const;

export const imageToVideoOptionsSchema = z.object({
  durationSeconds: z.number().min(1).max(60).default(5),
  aspectRatio: z.enum(IMAGE_TO_VIDEO_ASPECT_RATIOS).default("16:9"),
  resolution: z.enum(IMAGE_TO_VIDEO_RESOLUTIONS).default("1080p"),
  fitMode: z.enum(IMAGE_TO_VIDEO_FIT_MODES).default("fit"),
  backgroundColor: hexColorSchema.default("#000000"),
  motion: z.enum(IMAGE_TO_VIDEO_MOTIONS).default("static"),
  fps: z.number().int().refine((v) => v === 24 || v === 30 || v === 60, {
    message: "Frame rate must be 24, 30, or 60 fps.",
  }).default(30),
  outputFilename: z.string().max(120).optional(),
});

export type ImageToVideoOptions = z.infer<typeof imageToVideoOptionsSchema>;

export function getImageToVideoDimensions(
  aspectRatio: ImageToVideoAspectRatio,
  resolution: ImageToVideoResolution,
): { width: number; height: number } {
  const shortSide = resolution === "720p" ? 720 : 1080;
  const longSide = resolution === "720p" ? 1280 : 1920;
  if (aspectRatio === "9:16") return { width: shortSide, height: longSide };
  if (aspectRatio === "1:1") return { width: shortSide, height: shortSide };
  return { width: longSide, height: shortSide };
}

export const GIF_TO_VIDEO_FPS_MODES = ["source", "24", "30", "60"] as const;
export type GifToVideoFpsMode = (typeof GIF_TO_VIDEO_FPS_MODES)[number];

export const gifToVideoOptionsSchema = z.object({
  aspectRatio: z.enum(IMAGE_TO_VIDEO_ASPECT_RATIOS).default("16:9"),
  resolution: z.enum(IMAGE_TO_VIDEO_RESOLUTIONS).default("1080p"),
  fitMode: z.enum(IMAGE_TO_VIDEO_FIT_MODES).default("fit"),
  backgroundColor: hexColorSchema.default("#FFFFFF"),
  fpsMode: z.enum(GIF_TO_VIDEO_FPS_MODES).default("source"),
  /** Number of times to play the GIF sequentially (1–10; never infinite). */
  loopCount: z.number().int().min(1).max(10).default(1),
  outputFilename: z.string().max(120).optional(),
});

export type GifToVideoOptions = z.infer<typeof gifToVideoOptionsSchema>;

export const GIF_SPEED_PRESETS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3] as const;

export const changeGifSpeedOptionsSchema = z.object({
  /** Speed factor (0.25x = slower, 1x = unchanged, 3x = faster). */
  speed: z.number().min(0.25).max(3).default(1.5),
  /** Optional loop override: "preserve", "forever", or "once". */
  loopMode: z.enum(["preserve", "forever", "once"]).default("preserve"),
  outputFilename: z.string().max(120).optional(),
});

export type ChangeGifSpeedOptions = z.infer<typeof changeGifSpeedOptionsSchema>;

/** Minimum frame delay in centiseconds (2 cs = 20 ms) to avoid browser clamping of 0/1 cs delays. */
export const GIF_MIN_DELAY_CS = 2;
/** Maximum frame delay in centiseconds (6000 cs = 60 s) to avoid unbounded animation durations. */
export const GIF_MAX_DELAY_CS = 6000;

export function scaleGifDelayCs(delayCs: number, speed: number): number {
  const safeInput = delayCs > 0 ? delayCs : 10;
  const scaled = Math.round(safeInput / Math.max(0.25, Math.min(3, speed)));
  return Math.max(GIF_MIN_DELAY_CS, Math.min(GIF_MAX_DELAY_CS, scaled));
}

export const AUDIO_SPEED_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;

export const changeAudioSpeedOptionsSchema = z.object({
  /** Playback speed factor (0.25x = slower, 1x = unchanged, 4x = faster). */
  speed: z.number().min(0.25).max(4).default(1),
  /** Preserve pitch using FFmpeg atempo chain (default true). */
  preservePitch: z.boolean().default(true),
  outputFormat: z.enum(["mp3", "wav", "m4a", "flac", "ogg"]).default("mp3"),
  outputFilename: z.string().max(120).optional(),
});

export type ChangeAudioSpeedOptions = z.infer<typeof changeAudioSpeedOptionsSchema>;

export const AUDIO_COMPRESS_PRESETS = ["smaller", "balanced", "high", "custom"] as const;
export type AudioCompressPreset = (typeof AUDIO_COMPRESS_PRESETS)[number];

export const AUDIO_COMPRESS_FORMATS = ["mp3", "m4a", "opus", "ogg"] as const;
export type AudioCompressFormat = (typeof AUDIO_COMPRESS_FORMATS)[number];

export const compressAudioOptionsSchema = z.object({
  preset: z.enum(AUDIO_COMPRESS_PRESETS).default("balanced"),
  outputFormat: z.enum(AUDIO_COMPRESS_FORMATS).default("mp3"),
  customBitrateKbps: z.number().int().min(32).max(320).default(128),
  sampleRate: z.enum(["source", "44100", "48000", "22050"]).default("source"),
  channels: z.enum(["source", "mono", "stereo"]).default("source"),
  preserveMetadata: z.boolean().default(true),
  outputFilename: z.string().max(120).optional(),
});

export type CompressAudioOptions = z.infer<typeof compressAudioOptionsSchema>;

export function resolveCompressBitrateKbps(
  preset: AudioCompressPreset,
  format: AudioCompressFormat,
  customKbps: number,
): number {
  if (preset === "custom") return Math.min(320, Math.max(32, Math.round(customKbps)));
  if (format === "opus") {
    return preset === "smaller" ? 64 : preset === "high" ? 128 : 96;
  }
  return preset === "smaller" ? 96 : preset === "high" ? 192 : 128;
}

export const cutAudioOptionsSchema = z
  .object({
    startSeconds: z.number().min(0).default(0),
    endSeconds: z.number().positive(),
    mode: z.enum(["precise", "fast"]).default("precise"),
    outputFormat: z.enum(["mp3", "wav", "m4a", "flac", "ogg"]).default("mp3"),
    outputFilename: z.string().max(120).optional(),
  })
  .refine((d) => d.endSeconds > d.startSeconds, {
    message: "End time must be greater than start time.",
    path: ["endSeconds"],
  });

export type CutAudioOptions = z.infer<typeof cutAudioOptionsSchema>;

export const VOLUME_MODES = ["gain", "peak", "loudness"] as const;
export type VolumeMode = (typeof VOLUME_MODES)[number];

export const VOLUME_GAIN_PRESETS = [
  { label: "Subtle (+3 dB)", gainDb: 3 },
  { label: "Moderate (+6 dB)", gainDb: 6 },
  { label: "Strong (+10 dB)", gainDb: 10 },
] as const;

export const increaseVolumeOptionsSchema = z.object({
  mode: z.enum(VOLUME_MODES).default("gain"),
  /** Custom gain in dB when mode === "gain" (-12 to +24 dB). */
  gainDb: z.number().min(-12).max(24).default(6),
  /** Target integrated loudness in LUFS when mode === "loudness" (-24 to -9 LUFS). */
  targetLufs: z.number().min(-24).max(-9).default(-14),
  /** Apply safety limiter (-1 dBFS ceiling) to prevent digital clipping. */
  preventClipping: z.boolean().default(true),
  outputFormat: z.enum(["mp3", "wav", "m4a", "flac", "ogg"]).default("mp3"),
  outputFilename: z.string().max(120).optional(),
});

export type IncreaseVolumeOptions = z.infer<typeof increaseVolumeOptionsSchema>;

export const MERGE_AUDIO_MIN_COUNT = 2;
export const MERGE_AUDIO_MAX_COUNT = 20;

export const mergeAudioOptionsSchema = z.object({
  /** Optional silence inserted between tracks in seconds (0 = gapless). */
  gapSeconds: z.number().min(0).max(10).default(0),
  normalize: z.boolean().default(false),
  outputFormat: z.enum(["mp3", "wav", "m4a", "flac", "ogg"]).default("mp3"),
  outputFilename: z.string().max(120).optional(),
});

export type MergeAudioOptions = z.infer<typeof mergeAudioOptionsSchema>;

export const MIX_AUDIO_MIN_COUNT = 2;
export const MIX_AUDIO_MAX_COUNT = 10;

export const mixTrackOptionsSchema = z.object({
  volumePercent: z.number().min(0).max(200).default(100),
  muted: z.boolean().default(false),
  solo: z.boolean().default(false),
  /** Stereo pan (-1.0 = full left, 0 = center, +1.0 = full right). */
  pan: z.number().min(-1).max(1).default(0),
  /** Start delay in seconds (0–300s). */
  delaySeconds: z.number().min(0).max(300).default(0),
});

export type MixTrackOptions = z.infer<typeof mixTrackOptionsSchema>;

export const mixAudioOptionsSchema = z.object({
  tracks: z.array(mixTrackOptionsSchema).min(MIX_AUDIO_MIN_COUNT).max(MIX_AUDIO_MAX_COUNT),
  durationMode: z.enum(["longest", "shortest"]).default("longest"),
  normalize: z.boolean().default(false),
  preventClipping: z.boolean().default(true),
  outputFormat: z.enum(["mp3", "wav", "m4a", "flac", "ogg"]).default("mp3"),
  outputFilename: z.string().max(120).optional(),
});

export type MixAudioOptions = z.infer<typeof mixAudioOptionsSchema>;

export const AUDIO_VISUALIZER_STYLES = ["waveform", "bars", "spectrum"] as const;
export type AudioVisualizerStyle = (typeof AUDIO_VISUALIZER_STYLES)[number];

export const audioToVideoOptionsSchema = z.object({
  style: z.enum(AUDIO_VISUALIZER_STYLES).default("waveform"),
  aspectRatio: z.enum(IMAGE_TO_VIDEO_ASPECT_RATIOS).default("16:9"),
  resolution: z.enum(IMAGE_TO_VIDEO_RESOLUTIONS).default("720p"),
  backgroundColor: hexColorSchema.default("#000000"),
  accentColor: hexColorSchema.default("#FA500F"),
  fps: z.number().int().refine((v) => v === 24 || v === 30 || v === 60, {
    message: "Frame rate must be 24, 30, or 60 fps.",
  }).default(30),
  outputFilename: z.string().max(120).optional(),
});

export type AudioToVideoOptions = z.infer<typeof audioToVideoOptionsSchema>;

export const NOISE_REDUCTION_PRESETS = ["light", "balanced", "strong", "custom"] as const;
export type NoiseReductionPreset = (typeof NOISE_REDUCTION_PRESETS)[number];

export const removeNoiseOptionsSchema = z.object({
  preset: z.enum(NOISE_REDUCTION_PRESETS).default("balanced"),
  /** Noise reduction amount in dB when preset === "custom" (1–40). */
  reductionDb: z.number().min(1).max(40).default(16),
  /** Noise floor threshold in dB when preset === "custom" (-80 to -10). */
  noiseFloorDb: z.number().min(-80).max(-10).default(-25),
  outputFormat: z.enum(["mp3", "wav", "m4a", "flac", "ogg"]).default("wav"),
  outputFilename: z.string().max(120).optional(),
});

export type RemoveNoiseOptions = z.infer<typeof removeNoiseOptionsSchema>;

export function resolveNoiseReductionParams(options: RemoveNoiseOptions): {
  nr: number;
  nf: number;
} {
  if (options.preset === "light") return { nr: 8, nf: -30 };
  if (options.preset === "strong") return { nr: 26, nf: -20 };
  if (options.preset === "balanced") return { nr: 16, nf: -25 };
  return {
    nr: Math.min(40, Math.max(1, Math.round(options.reductionDb))),
    nf: Math.min(-10, Math.max(-80, Math.round(options.noiseFloorDb))),
  };
}

export const repairM4aOptionsSchema = z.object({
  /** Allow fallback re-encoding if lossless container remux fails. */
  allowReencode: z.boolean().default(true),
  outputFilename: z.string().max(120).optional(),
});

export type RepairM4aOptions = z.infer<typeof repairM4aOptionsSchema>;

export const ADD_TRANSITION_MODES = [
  "fade-in",
  "fade-out",
  "fade-both",
  "crossfade",
] as const;
export type AddTransitionMode = (typeof ADD_TRANSITION_MODES)[number];

export const ADD_TRANSITION_CURVES = [
  "tri",
  "qsin",
  "esin",
  "hsin",
  "log",
  "exp",
] as const;
export type AddTransitionCurve = (typeof ADD_TRANSITION_CURVES)[number];

export const ADD_TRANSITION_MAX_COUNT = 10;

export const addTransitionOptionsSchema = z.object({
  mode: z.enum(ADD_TRANSITION_MODES).default("fade-both"),
  /** Fade-in or crossfade duration in seconds (0.1–30s). */
  fadeInSeconds: z.number().min(0.1).max(30).default(2),
  /** Fade-out duration in seconds (0.1–30s). */
  fadeOutSeconds: z.number().min(0.1).max(30).default(2),
  /** Crossfade overlap duration in seconds for multi-clip transitions (0.1–15s). */
  crossfadeSeconds: z.number().min(0.1).max(15).default(2),
  curve: z.enum(ADD_TRANSITION_CURVES).default("tri"),
  outputFormat: z.enum(["mp3", "wav", "m4a", "flac", "ogg"]).default("mp3"),
  outputFilename: z.string().max(120).optional(),
});

export type AddTransitionOptions = z.infer<typeof addTransitionOptionsSchema>;

export const removeAudioFromVideoOptionsSchema = z.object({
  outputFormat: z.enum(["mp4", "mkv", "mov", "webm"]).default("mp4"),
  outputFilename: z.string().max(120).optional(),
});

export type RemoveAudioFromVideoOptions = z.infer<typeof removeAudioFromVideoOptionsSchema>;

export const REMOVE_SILENCE_MODES = ["trim-edges", "remove-all"] as const;
export type RemoveSilenceMode = (typeof REMOVE_SILENCE_MODES)[number];

export const removeSilenceOptionsSchema = z.object({
  mode: z.enum(REMOVE_SILENCE_MODES).default("remove-all"),
  /** Silence threshold in dB (-60 to -10, default -35 dB). */
  thresholdDb: z.number().min(-60).max(-10).default(-35),
  /** Minimum continuous silence duration to remove in seconds (0.1–10s). */
  minSilenceSeconds: z.number().min(0.1).max(10).default(0.5),
  outputFormat: z.enum(["mp3", "wav", "m4a", "flac", "ogg"]).default("mp3"),
  outputFilename: z.string().max(120).optional(),
});

export type RemoveSilenceOptions = z.infer<typeof removeSilenceOptionsSchema>;
