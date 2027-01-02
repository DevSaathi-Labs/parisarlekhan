import {
  AUDIO_FORMAT_STRATEGIES,
  AUDIO_TARGET_FORMATS,
  type AudioTargetFormat,
} from "./formats";

export type AudioEncodingKind = "lossy" | "lossless" | "pcm";
export type AudioConversionDirection = "to-format" | "from-format";

export interface AudioMetadataCapabilities {
  title: boolean;
  artist: boolean;
  album: boolean;
  albumArtist: boolean;
  year: boolean;
  genre: boolean;
  track: boolean;
  disc: boolean;
  comment: boolean;
  artwork: boolean;
}

export interface AudioFormatProfile {
  id: AudioTargetFormat;
  displayName: string;
  extensions: string[];
  /** Actual container format (e.g. "mp4", "ogg", "wav"). */
  container: string;
  /** Primary audio codec name (distinct from container). */
  codec: string;
  kind: AudioEncodingKind;
  mimeType: string;
  encoderCandidates: string[];
  decoderCandidates: string[];
  muxerCandidates: string[];
  supportedSampleRates: number[];
  supportedChannelLayouts: ("mono" | "stereo" | "preserve")[];
  supportsBitrate: boolean;
  supportsCompressionLevel: boolean;
  supportsBitDepth: boolean;
  supportsArtwork: boolean;
  browserPlayable: boolean;
  requiresPreviewDerivative: boolean;
  metadata: AudioMetadataCapabilities;
  encodingLimitations: string[];
  decodingLimitations: string[];
  validationNotes: string;
}

const FULL_METADATA: AudioMetadataCapabilities = {
  title: true,
  artist: true,
  album: true,
  albumArtist: true,
  year: true,
  genre: true,
  track: true,
  disc: true,
  comment: true,
  artwork: true,
};

const BASIC_TEXT_METADATA: AudioMetadataCapabilities = {
  title: true,
  artist: true,
  album: true,
  albumArtist: false,
  year: true,
  genre: true,
  track: true,
  disc: false,
  comment: true,
  artwork: false,
};

const NO_METADATA: AudioMetadataCapabilities = {
  title: false,
  artist: false,
  album: false,
  albumArtist: false,
  year: false,
  genre: false,
  track: false,
  disc: false,
  comment: false,
  artwork: false,
};

/**
 * Centralized 11-format profile registry distinguishing containers from codecs.
 * All 11 individual audio converters load their rules and UI labels from here.
 */
export const AUDIO_FORMAT_PROFILES: Record<AudioTargetFormat, AudioFormatProfile> = {
  mp3: {
    id: "mp3",
    displayName: "MP3",
    extensions: [".mp3"],
    container: "mp3",
    codec: "mp3",
    kind: "lossy",
    mimeType: AUDIO_FORMAT_STRATEGIES.mp3.mimeType,
    encoderCandidates: ["libmp3lame", "mp3"],
    decoderCandidates: ["mp3float", "mp3"],
    muxerCandidates: ["mp3"],
    supportedSampleRates: [22050, 32000, 44100, 48000],
    supportedChannelLayouts: ["preserve", "mono", "stereo"],
    supportsBitrate: true,
    supportsCompressionLevel: false,
    supportsBitDepth: false,
    supportsArtwork: true,
    browserPlayable: true,
    requiresPreviewDerivative: false,
    metadata: FULL_METADATA,
    encodingLimitations: ["Lossy perceptual encoding; max 320 kbps CBR.", "Supports mono and stereo only."],
    decodingLimitations: ["Cannot restore detail discarded by prior lossy compression."],
    validationNotes: "Writes ID3v2.3 + ID3v1 tags for broad player compatibility.",
  },
  aiff: {
    id: "aiff",
    displayName: "AIFF",
    extensions: [".aiff", ".aif"],
    container: "aiff",
    codec: "pcm_s16be",
    kind: "pcm",
    mimeType: AUDIO_FORMAT_STRATEGIES.aiff.mimeType,
    encoderCandidates: ["pcm_s16be", "pcm_s24be"],
    decoderCandidates: ["pcm_s16be", "pcm_s24be", "pcm_s32be"],
    muxerCandidates: ["aiff"],
    supportedSampleRates: [22050, 32000, 44100, 48000],
    supportedChannelLayouts: ["preserve", "mono", "stereo"],
    supportsBitrate: false,
    supportsCompressionLevel: false,
    supportsBitDepth: true,
    supportsArtwork: false,
    browserPlayable: false,
    requiresPreviewDerivative: true,
    metadata: BASIC_TEXT_METADATA,
    encodingLimitations: ["Uncompressed PCM produces significantly larger files."],
    decodingLimitations: ["Many browsers cannot play AIFF natively."],
    validationNotes: "Converting from lossy sources to AIFF does not restore lost fidelity.",
  },
  alac: {
    id: "alac",
    displayName: "ALAC",
    extensions: [".m4a"],
    container: "mp4",
    codec: "alac",
    kind: "lossless",
    mimeType: AUDIO_FORMAT_STRATEGIES.alac.mimeType,
    encoderCandidates: ["alac"],
    decoderCandidates: ["alac"],
    muxerCandidates: ["ipod", "mp4"],
    supportedSampleRates: [22050, 32000, 44100, 48000],
    supportedChannelLayouts: ["preserve", "mono", "stereo"],
    supportsBitrate: false,
    supportsCompressionLevel: false,
    supportsBitDepth: true,
    supportsArtwork: true,
    browserPlayable: false,
    requiresPreviewDerivative: true,
    metadata: FULL_METADATA,
    encodingLimitations: ["ALAC is a lossless codec stored inside an MP4/M4A container."],
    decodingLimitations: ["Non-Safari browsers often lack native ALAC playback."],
    validationNotes: "Verify codec=alac (not merely .m4a extension).",
  },
  amr: {
    id: "amr",
    displayName: "AMR",
    extensions: [".amr"],
    container: "amr",
    codec: "amr_nb",
    kind: "lossy",
    mimeType: AUDIO_FORMAT_STRATEGIES.amr.mimeType,
    encoderCandidates: ["libopencore_amrnb", "amr_nb"],
    decoderCandidates: ["amrnb", "libopencore_amrnb"],
    muxerCandidates: ["amr"],
    supportedSampleRates: [8000],
    supportedChannelLayouts: ["mono"],
    supportsBitrate: false,
    supportsCompressionLevel: false,
    supportsBitDepth: false,
    supportsArtwork: false,
    browserPlayable: false,
    requiresPreviewDerivative: true,
    metadata: NO_METADATA,
    encodingLimitations: [
      "Requires optional libopencore_amrnb library in FFmpeg.",
      "Fixed 8 kHz mono speech-grade compression (12.2 kbps).",
    ],
    decodingLimitations: ["Not natively playable in desktop web browsers."],
    validationNotes: "Warn users before converting stereo music to AMR.",
  },
  flac: {
    id: "flac",
    displayName: "FLAC",
    extensions: [".flac"],
    container: "flac",
    codec: "flac",
    kind: "lossless",
    mimeType: AUDIO_FORMAT_STRATEGIES.flac.mimeType,
    encoderCandidates: ["flac"],
    decoderCandidates: ["flac"],
    muxerCandidates: ["flac"],
    supportedSampleRates: [22050, 32000, 44100, 48000],
    supportedChannelLayouts: ["preserve", "mono", "stereo"],
    supportsBitrate: false,
    supportsCompressionLevel: true,
    supportsBitDepth: true,
    supportsArtwork: true,
    browserPlayable: true,
    requiresPreviewDerivative: false,
    metadata: FULL_METADATA,
    encodingLimitations: ["Compression level trades encode speed vs file size, not audio quality."],
    decodingLimitations: ["Converting from lossy sources does not restore lost audio data."],
    validationNotes: "Preserves Vorbis comments cleanly.",
  },
  m4a: {
    id: "m4a",
    displayName: "M4A",
    extensions: [".m4a"],
    container: "mp4",
    codec: "aac",
    kind: "lossy",
    mimeType: AUDIO_FORMAT_STRATEGIES.m4a.mimeType,
    encoderCandidates: ["aac", "libfdk_aac"],
    decoderCandidates: ["aac"],
    muxerCandidates: ["ipod", "mp4"],
    supportedSampleRates: [22050, 32000, 44100, 48000],
    supportedChannelLayouts: ["preserve", "mono", "stereo"],
    supportsBitrate: true,
    supportsCompressionLevel: false,
    supportsBitDepth: false,
    supportsArtwork: true,
    browserPlayable: true,
    requiresPreviewDerivative: false,
    metadata: FULL_METADATA,
    encodingLimitations: ["M4A is a container that can hold AAC (lossy) or ALAC (lossless)."],
    decodingLimitations: ["Always inspect the actual audio codec via FFprobe."],
    validationNotes: "Written with +faststart for smooth streaming playback.",
  },
  m4r: {
    id: "m4r",
    displayName: "M4R",
    extensions: [".m4r"],
    container: "mp4",
    codec: "aac",
    kind: "lossy",
    mimeType: AUDIO_FORMAT_STRATEGIES.m4r.mimeType,
    encoderCandidates: ["aac"],
    decoderCandidates: ["aac"],
    muxerCandidates: ["ipod", "mp4"],
    supportedSampleRates: [22050, 32000, 44100, 48000],
    supportedChannelLayouts: ["preserve", "mono", "stereo"],
    supportsBitrate: true,
    supportsCompressionLevel: false,
    supportsBitDepth: false,
    supportsArtwork: false,
    browserPlayable: false,
    requiresPreviewDerivative: true,
    metadata: BASIC_TEXT_METADATA,
    encodingLimitations: ["iOS ringtones are conventionally limited to 30–40 seconds."],
    decodingLimitations: ["Ringtone extension is not consistently recognized by <audio> elements."],
    validationNotes: "Surface a duration warning when source exceeds 40 seconds.",
  },
  ogg: {
    id: "ogg",
    displayName: "OGG",
    extensions: [".ogg", ".oga"],
    container: "ogg",
    codec: "vorbis",
    kind: "lossy",
    mimeType: AUDIO_FORMAT_STRATEGIES.ogg.mimeType,
    encoderCandidates: ["libvorbis", "vorbis"],
    decoderCandidates: ["libvorbis", "vorbis"],
    muxerCandidates: ["ogg"],
    supportedSampleRates: [22050, 32000, 44100, 48000],
    supportedChannelLayouts: ["preserve", "mono", "stereo"],
    supportsBitrate: true,
    supportsCompressionLevel: false,
    supportsBitDepth: false,
    supportsArtwork: true,
    browserPlayable: true,
    requiresPreviewDerivative: false,
    metadata: FULL_METADATA,
    encodingLimitations: ["Requires libvorbis; OGG container may also carry Opus or FLAC."],
    decodingLimitations: ["Legacy Safari versions have limited OGG Vorbis support."],
    validationNotes: "Distinguish Vorbis vs Opus codec inside OGG containers.",
  },
  opus: {
    id: "opus",
    displayName: "OPUS",
    extensions: [".opus"],
    container: "ogg",
    codec: "opus",
    kind: "lossy",
    mimeType: AUDIO_FORMAT_STRATEGIES.opus.mimeType,
    encoderCandidates: ["libopus"],
    decoderCandidates: ["libopus", "opus"],
    muxerCandidates: ["opus", "ogg"],
    supportedSampleRates: [48000],
    supportedChannelLayouts: ["preserve", "mono", "stereo"],
    supportsBitrate: true,
    supportsCompressionLevel: false,
    supportsBitDepth: false,
    supportsArtwork: false,
    browserPlayable: true,
    requiresPreviewDerivative: false,
    metadata: BASIC_TEXT_METADATA,
    encodingLimitations: ["Opus operates internally at 48 kHz; requires libopus."],
    decodingLimitations: ["Limited support in older Windows Media Player versions."],
    validationNotes: "Modern low-bitrate lossy codec ideal for voice and streaming.",
  },
  wav: {
    id: "wav",
    displayName: "WAV",
    extensions: [".wav"],
    container: "wav",
    codec: "pcm_s16le",
    kind: "pcm",
    mimeType: AUDIO_FORMAT_STRATEGIES.wav.mimeType,
    encoderCandidates: ["pcm_s16le", "pcm_s24le", "pcm_f32le"],
    decoderCandidates: ["pcm_s16le", "pcm_s24le", "pcm_s32le", "pcm_f32le"],
    muxerCandidates: ["wav"],
    supportedSampleRates: [22050, 32000, 44100, 48000],
    supportedChannelLayouts: ["preserve", "mono", "stereo"],
    supportsBitrate: false,
    supportsCompressionLevel: false,
    supportsBitDepth: true,
    supportsArtwork: false,
    browserPlayable: true,
    requiresPreviewDerivative: false,
    metadata: BASIC_TEXT_METADATA,
    encodingLimitations: ["Uncompressed PCM creates large files; RIFF metadata is limited."],
    decodingLimitations: ["Converting from lossy audio cannot restore lost detail."],
    validationNotes: "Default pcm_s16le preserves broad DAW/editor compatibility.",
  },
  wma: {
    id: "wma",
    displayName: "WMA",
    extensions: [".wma"],
    container: "asf",
    codec: "wmav2",
    kind: "lossy",
    mimeType: AUDIO_FORMAT_STRATEGIES.wma.mimeType,
    encoderCandidates: ["wmav2", "wmav1"],
    decoderCandidates: ["wmav2", "wmav1", "wmapro", "wmalossless"],
    muxerCandidates: ["asf"],
    supportedSampleRates: [22050, 32000, 44100, 48000],
    supportedChannelLayouts: ["preserve", "mono", "stereo"],
    supportsBitrate: true,
    supportsCompressionLevel: false,
    supportsBitDepth: false,
    supportsArtwork: false,
    browserPlayable: false,
    requiresPreviewDerivative: true,
    metadata: BASIC_TEXT_METADATA,
    encodingLimitations: ["Legacy Windows Media format; no modern browser playback."],
    decodingLimitations: ["DRM-protected WMA files cannot be converted."],
    validationNotes: "Always verify output with FFprobe + null decode.",
  },
};

export function isNoOpAudioConversion(input: {
  sourceCodec?: string;
  sourceExtension?: string;
  targetFormat: AudioTargetFormat;
}): boolean {
  const target = AUDIO_FORMAT_PROFILES[input.targetFormat];
  const ext = (input.sourceExtension ?? "").toLowerCase();
  const codec = (input.sourceCodec ?? "").toLowerCase();

  // Distinguish ALAC vs AAC inside .m4a by inspecting the actual codec.
  if (input.targetFormat === "alac") {
    return codec === "alac";
  }
  if (input.targetFormat === "m4a") {
    return ext === ".m4a" && codec === "aac";
  }
  if (input.targetFormat === "ogg") {
    return target.extensions.includes(ext) && (codec === "vorbis" || codec === "libvorbis");
  }
  if (input.targetFormat === "opus") {
    return codec === "opus" || codec === "libopus";
  }
  return target.extensions.includes(ext) && (!codec || codec === target.codec);
}

export function getCompatibleTargetFormats(
  direction: AudioConversionDirection,
  focusFormat: AudioTargetFormat,
  enabledFormats: readonly AudioTargetFormat[] = AUDIO_TARGET_FORMATS,
): AudioTargetFormat[] {
  if (direction === "to-format") {
    return enabledFormats.includes(focusFormat) ? [focusFormat] : [];
  }
  return enabledFormats.filter((fmt) => fmt !== focusFormat);
}
