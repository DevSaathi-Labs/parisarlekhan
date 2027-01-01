import type { z } from "zod";
import type {
  addImageToMp3OptionsSchema,
  effectSettingsSchema,
  mp3MetadataSchema,
  videoSettingsSchema,
  videoToAudioOptionsSchema,
} from "../schemas/jobs";
import type { AudioOutputFormat, JobStage } from "../constants/media";

export type Mp3MetadataInput = z.infer<typeof mp3MetadataSchema>;
export type EffectSettings = z.infer<typeof effectSettingsSchema>;
export type VideoSettings = z.infer<typeof videoSettingsSchema>;
export type ImagePosition = VideoSettings["imagePosition"];
export type AddImageToMp3Options = z.infer<typeof addImageToMp3OptionsSchema>;
export type VideoToAudioOptions = z.infer<typeof videoToAudioOptionsSchema>;
export type ConversionMode = AddImageToMp3Options["mode"];
export type ToolId =
  | "add-image-to-mp3"
  | "video-to-audio"
  | "audio-converter"
  | "video-converter"
  | "blur-image"
  | "brighten-image"
  | "cut-image"
  | "resize-image"
  | "rotate-image"
  | "watermark-image"
  | "merge-images"
  | "compress-image"
  | "convert-image"
  | "change-background"
  | "remove-background"
  | "extract-from-video"
  | "image-to-video"
  | "gif-to-video"
  | "change-gif-speed"
  | "change-audio-speed"
  | "compress-audio"
  | "cut-audio"
  | "increase-volume"
  | "merge-audio"
  | "mix-audio"
  | "audio-to-video"
  | "remove-noise"
  | "repair-m4a"
  | "add-transition"
  | "remove-audio-from-video"
  | "remove-silence"
  | "video-edit";

export type JobStatus = "queued" | "processing" | "completed" | "failed" | "cancelled";

export interface JobProgressSnapshot {
  percent: number;
  stage: JobStage;
  message: string;
  updatedAt: string;
}

export interface JobOutputInfo {
  filename: string;
  mimeType: string;
  format: string;
  sizeBytes: number;
  durationSeconds?: number;
  width?: number;
  height?: number;
  hasCoverArt?: boolean;
  sampleRate?: number;
  channels?: number;
  codec?: string;
}

export interface JobPublicRecord {
  id: string;
  toolId: ToolId;
  mode:
    | ConversionMode
    | "extract-audio"
    | "convert-audio"
    | "convert-video"
    | "blur-image"
    | "brighten-image"
    | "cut-image"
    | "resize-image"
    | "rotate-image"
    | "watermark-image"
    | "merge-images"
    | "compress-image"
    | "convert-image"
    | "change-background"
    | "remove-background"
    | "extract-from-video"
    | "image-to-video"
    | "gif-to-video"
    | "change-gif-speed"
    | "change-audio-speed"
    | "compress-audio"
    | "cut-audio"
    | "increase-volume"
    | "merge-audio"
    | "mix-audio"
    | "audio-to-video"
    | "remove-noise"
    | "repair-m4a"
    | "add-transition"
    | "remove-audio-from-video"
    | "remove-silence"
    | "video-edit";
  status: JobStatus;
  progress: JobProgressSnapshot;
  downloadToken?: string;
  output?: JobOutputInfo;
  error?: string;
  warnings?: string[];
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
}

export interface AudioStreamInfo {
  /** Zero-based index among audio streams (used with FFmpeg `-map 0:a:<index>`). */
  audioIndex: number;
  codec: string;
  channels?: number;
  sampleRate?: number;
  bitrate?: number;
  language?: string;
  title?: string;
}

export interface VideoInspectionResult {
  format: string;
  durationSeconds: number;
  hasVideo: boolean;
  width?: number;
  height?: number;
  audioStreams: AudioStreamInfo[];
}

export interface ProcessorCapabilities {
  videoToAudioFormats: AudioOutputFormat[];
  audioConvertFormats: string[];
  videoConvertFormats: string[];
  encoders: Record<string, boolean>;
  muxers: Record<string, boolean>;
}

export interface AudioInspectionResult {
  format: string;
  durationSeconds: number;
  bitrate?: number;
  sampleRate?: number;
  channels?: number;
  metadata: Mp3MetadataInput;
  hasCoverArt: boolean;
}

export interface ImageInspectionResult {
  format: string;
  width: number;
  height: number;
  pixelCount?: number;
  hasAlpha: boolean;
  frameCount: number;
  colorspace?: string;
  bitDepth?: number;
  orientation?: string;
  hasIccProfile?: boolean;
}
