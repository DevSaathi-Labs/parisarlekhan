import { z } from "zod";
import { AUDIO_BITRATES, AUDIO_SAMPLE_RATES } from "./media";

export const VIDEO_TARGET_FORMATS = [
  "mp4",
  "mkv",
  "mov",
  "webm",
  "avi",
  "flv",
  "3gp",
  "wmv",
] as const;
export type VideoTargetFormat = (typeof VIDEO_TARGET_FORMATS)[number];

export const AUDIO_TARGET_FORMATS = [
  "mp3",
  "wav",
  "flac",
  "m4a",
  "m4r",
  "alac",
  "aiff",
  "ogg",
  "opus",
  "amr",
  "wma",
] as const;
export type AudioTargetFormat = (typeof AUDIO_TARGET_FORMATS)[number];

export const VIDEO_QUALITY_PRESETS = ["smaller", "balanced", "higher"] as const;
export type VideoQualityPreset = (typeof VIDEO_QUALITY_PRESETS)[number];

export const VIDEO_RESOLUTION_PRESETS = ["source", "1080p", "720p", "480p"] as const;
export type VideoResolutionPreset = (typeof VIDEO_RESOLUTION_PRESETS)[number];

export interface VideoFormatStrategy {
  id: VideoTargetFormat;
  label: string;
  extension: string;
  mimeType: string;
  muxer: string;
  videoEncoder: string;
  audioEncoder: string;
  preservesSubtitles: boolean;
  browserPlayable: boolean;
  notes: string;
}

export const VIDEO_FORMAT_STRATEGIES: Record<VideoTargetFormat, VideoFormatStrategy> = {
  mp4: {
    id: "mp4",
    label: "MP4 (H.264 / AAC)",
    extension: ".mp4",
    mimeType: "video/mp4",
    muxer: "mp4",
    videoEncoder: "libx264",
    audioEncoder: "aac",
    preservesSubtitles: false,
    browserPlayable: true,
    notes: "Best compatibility across browsers, phones and social platforms.",
  },
  mkv: {
    id: "mkv",
    label: "MKV (H.264 / AAC)",
    extension: ".mkv",
    mimeType: "video/x-matroska",
    muxer: "matroska",
    videoEncoder: "libx264",
    audioEncoder: "aac",
    preservesSubtitles: true,
    browserPlayable: false,
    notes: "Flexible container supporting compatible subtitle stream copy.",
  },
  mov: {
    id: "mov",
    label: "MOV (H.264 / AAC)",
    extension: ".mov",
    mimeType: "video/quicktime",
    muxer: "mov",
    videoEncoder: "libx264",
    audioEncoder: "aac",
    preservesSubtitles: false,
    browserPlayable: true,
    notes: "Widely supported on macOS, iOS and editing tools.",
  },
  webm: {
    id: "webm",
    label: "WebM (VP9 / Opus)",
    extension: ".webm",
    mimeType: "video/webm",
    muxer: "webm",
    videoEncoder: "libvpx-vp9",
    audioEncoder: "libopus",
    preservesSubtitles: false,
    browserPlayable: true,
    notes: "Efficient open web format (slower encode than H.264).",
  },
  avi: {
    id: "avi",
    label: "AVI (MPEG-4 / MP3)",
    extension: ".avi",
    mimeType: "video/x-msvideo",
    muxer: "avi",
    videoEncoder: "mpeg4",
    audioEncoder: "libmp3lame",
    preservesSubtitles: false,
    browserPlayable: false,
    notes: "Legacy desktop video container.",
  },
  flv: {
    id: "flv",
    label: "FLV (H.264 / AAC)",
    extension: ".flv",
    mimeType: "video/x-flv",
    muxer: "flv",
    videoEncoder: "libx264",
    audioEncoder: "aac",
    preservesSubtitles: false,
    browserPlayable: false,
    notes: "Legacy Flash Video container.",
  },
  "3gp": {
    id: "3gp",
    label: "3GP (H.264 / AAC)",
    extension: ".3gp",
    mimeType: "video/3gpp",
    muxer: "3gp",
    videoEncoder: "libx264",
    audioEncoder: "aac",
    preservesSubtitles: false,
    browserPlayable: false,
    notes: "Compact legacy mobile container.",
  },
  wmv: {
    id: "wmv",
    label: "WMV (WMV2 / WMA)",
    extension: ".wmv",
    mimeType: "video/x-ms-wmv",
    muxer: "asf",
    videoEncoder: "wmv2",
    audioEncoder: "wmav2",
    preservesSubtitles: false,
    browserPlayable: false,
    notes: "Legacy Windows Media Video format.",
  },
};

export interface AudioFormatStrategy {
  id: AudioTargetFormat;
  label: string;
  extension: string;
  mimeType: string;
  muxer: string;
  encoder: string;
  lossless: boolean;
  supportsBitrate: boolean;
  supportsSampleRate: boolean;
  supportsChannels: boolean;
  browserPlayable: boolean;
  fixedSampleRate?: number;
  fixedChannels?: number;
  fixedBitrate?: string;
  metadataNote: string;
}

export const AUDIO_FORMAT_STRATEGIES: Record<AudioTargetFormat, AudioFormatStrategy> = {
  mp3: {
    id: "mp3",
    label: "MP3",
    extension: ".mp3",
    mimeType: "audio/mpeg",
    muxer: "mp3",
    encoder: "libmp3lame",
    lossless: false,
    supportsBitrate: true,
    supportsSampleRate: true,
    supportsChannels: true,
    browserPlayable: true,
    metadataNote: "Preserves standard ID3v2.3 text tags.",
  },
  wav: {
    id: "wav",
    label: "WAV (PCM)",
    extension: ".wav",
    mimeType: "audio/wav",
    muxer: "wav",
    encoder: "pcm_s16le",
    lossless: true,
    supportsBitrate: false,
    supportsSampleRate: true,
    supportsChannels: true,
    browserPlayable: true,
    metadataNote: "Limited RIFF metadata support; lossless encoding cannot restore lossy detail.",
  },
  flac: {
    id: "flac",
    label: "FLAC",
    extension: ".flac",
    mimeType: "audio/flac",
    muxer: "flac",
    encoder: "flac",
    lossless: true,
    supportsBitrate: false,
    supportsSampleRate: true,
    supportsChannels: true,
    browserPlayable: true,
    metadataNote: "Preserves Vorbis comments; lossless encoding cannot restore lossy detail.",
  },
  m4a: {
    id: "m4a",
    label: "M4A (AAC)",
    extension: ".m4a",
    mimeType: "audio/mp4",
    muxer: "ipod",
    encoder: "aac",
    lossless: false,
    supportsBitrate: true,
    supportsSampleRate: true,
    supportsChannels: true,
    browserPlayable: true,
    metadataNote: "Preserves standard MP4/iTunes metadata tags.",
  },
  m4r: {
    id: "m4r",
    label: "M4R (Ringtone)",
    extension: ".m4r",
    mimeType: "audio/mp4",
    muxer: "ipod",
    encoder: "aac",
    lossless: false,
    supportsBitrate: true,
    supportsSampleRate: true,
    supportsChannels: true,
    browserPlayable: false,
    metadataNote: "AAC ringtone container for iOS devices.",
  },
  alac: {
    id: "alac",
    label: "ALAC (Apple Lossless)",
    extension: ".m4a",
    mimeType: "audio/mp4",
    muxer: "ipod",
    encoder: "alac",
    lossless: true,
    supportsBitrate: false,
    supportsSampleRate: true,
    supportsChannels: true,
    browserPlayable: false,
    metadataNote: "Preserves MP4 tags; lossless encoding cannot restore lossy detail.",
  },
  aiff: {
    id: "aiff",
    label: "AIFF",
    extension: ".aiff",
    mimeType: "audio/aiff",
    muxer: "aiff",
    encoder: "pcm_s16be",
    lossless: true,
    supportsBitrate: false,
    supportsSampleRate: true,
    supportsChannels: true,
    browserPlayable: false,
    metadataNote: "Uncompressed PCM AIFF; basic metadata only.",
  },
  ogg: {
    id: "ogg",
    label: "OGG (Vorbis)",
    extension: ".ogg",
    mimeType: "audio/ogg",
    muxer: "ogg",
    encoder: "libvorbis",
    lossless: false,
    supportsBitrate: true,
    supportsSampleRate: true,
    supportsChannels: true,
    browserPlayable: true,
    metadataNote: "Preserves Vorbis comments.",
  },
  opus: {
    id: "opus",
    label: "OPUS",
    extension: ".opus",
    mimeType: "audio/ogg",
    muxer: "opus",
    encoder: "libopus",
    lossless: false,
    supportsBitrate: true,
    supportsSampleRate: false,
    supportsChannels: true,
    browserPlayable: true,
    metadataNote: "Preserves Opus tags; modern low-bitrate codec.",
  },
  amr: {
    id: "amr",
    label: "AMR (Narrowband)",
    extension: ".amr",
    mimeType: "audio/amr",
    muxer: "amr",
    encoder: "libopencore_amrnb",
    lossless: false,
    supportsBitrate: false,
    supportsSampleRate: false,
    supportsChannels: false,
    browserPlayable: false,
    fixedSampleRate: 8000,
    fixedChannels: 1,
    fixedBitrate: "12.2k",
    metadataNote: "Voice-grade 8 kHz mono; does not retain metadata tags.",
  },
  wma: {
    id: "wma",
    label: "WMA",
    extension: ".wma",
    mimeType: "audio/x-ms-wma",
    muxer: "asf",
    encoder: "wmav2",
    lossless: false,
    supportsBitrate: true,
    supportsSampleRate: true,
    supportsChannels: true,
    browserPlayable: false,
    metadataNote: "Basic ASF metadata tags only.",
  },
};

export const convertVideoOptionsSchema = z.object({
  targetFormat: z.enum(VIDEO_TARGET_FORMATS).default("mp4"),
  quality: z.enum(VIDEO_QUALITY_PRESETS).default("balanced"),
  resolution: z.enum(VIDEO_RESOLUTION_PRESETS).default("source"),
  preserveSubtitles: z.boolean().default(false),
  outputFilename: z.string().max(120).optional(),
});

export type ConvertVideoOptions = z.infer<typeof convertVideoOptionsSchema>;

export const convertAudioOptionsSchema = z.object({
  targetFormat: z.enum(AUDIO_TARGET_FORMATS).default("mp3"),
  bitrate: z.enum(AUDIO_BITRATES).default("192k"),
  sampleRate: z
    .number()
    .int()
    .refine((v) => (AUDIO_SAMPLE_RATES as readonly number[]).includes(v), "Unsupported sample rate")
    .optional(),
  channels: z.enum(["preserve", "mono", "stereo"]).default("preserve"),
  outputFilename: z.string().max(120).optional(),
});

export type ConvertAudioOptions = z.infer<typeof convertAudioOptionsSchema>;
