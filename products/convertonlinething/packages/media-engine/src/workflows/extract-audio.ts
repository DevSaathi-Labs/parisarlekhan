import {
  AUDIO_FORMAT_META,
  AUDIO_OUTPUT_FORMATS,
  validateTrimRange,
  type AudioOutputFormat,
  type AudioStreamInfo,
  type VideoInspectionResult,
  type VideoToAudioOptions,
} from "@convertonlinething/shared";
import { getAvailableEncoders, runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { validateAudioOutput } from "../audio/validation";

export async function inspectVideoForAudio(
  videoPath: string,
  options: { ffprobePath?: string } = {},
): Promise<VideoInspectionResult> {
  const probe = await probeMedia(videoPath, { ffprobePath: options.ffprobePath });
  const streams = probe.streams ?? [];

  const videoStream = streams.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic);
  const audioStreams: AudioStreamInfo[] = streams
    .filter((s) => s.codec_type === "audio")
    .map((s, audioIndex) => ({
      audioIndex,
      codec: (s.codec_name ?? "unknown").toLowerCase(),
      channels: s.channels,
      sampleRate: s.sample_rate ? Number(s.sample_rate) : undefined,
      bitrate: s.bit_rate ? Number(s.bit_rate) : undefined,
      language: s.tags?.language ?? s.tags?.LANGUAGE,
      title: s.tags?.title ?? s.tags?.TITLE,
    }));

  const durationSeconds = Number(probe.format?.duration ?? 0);
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new Error("Could not determine video duration. The file may be corrupted.");
  }

  return {
    format: (probe.format?.format_name ?? "video").toUpperCase(),
    durationSeconds,
    hasVideo: Boolean(videoStream),
    width: videoStream?.width,
    height: videoStream?.height,
    audioStreams,
  };
}

export async function detectVideoToAudioCapabilities(
  ffmpegPath?: string,
): Promise<{ videoToAudioFormats: AudioOutputFormat[]; encoders: Record<string, boolean> }> {
  const available = await getAvailableEncoders(ffmpegPath);
  const encoders: Record<string, boolean> = {};
  const videoToAudioFormats: AudioOutputFormat[] = [];

  for (const fmt of AUDIO_OUTPUT_FORMATS) {
    const encoderName = AUDIO_FORMAT_META[fmt].encoder;
    const supported = available.has(encoderName);
    encoders[encoderName] = supported;
    if (supported) videoToAudioFormats.push(fmt);
  }

  return { videoToAudioFormats, encoders };
}

export interface ExtractAudioInput {
  videoPath: string;
  outputPath: string;
  options: VideoToAudioOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}

export interface ExtractAudioResult {
  outputPath: string;
  format: AudioOutputFormat;
  mimeType: string;
  codec: string;
  durationSeconds: number;
  sampleRate?: number;
  channels?: number;
}

export async function extractAudioFromVideo(
  input: ExtractAudioInput,
): Promise<ExtractAudioResult> {
  input.onProgress?.(8, "Inspecting video and audio streams...");
  const inspection = await inspectVideoForAudio(input.videoPath, {
    ffprobePath: input.ffprobePath,
  });

  if (inspection.audioStreams.length === 0) {
    throw new Error("This video does not contain a usable audio stream.");
  }

  const streamIdx = input.options.audioStreamIndex;
  if (streamIdx < 0 || streamIdx >= inspection.audioStreams.length) {
    throw new Error("Selected audio track does not exist in this video.");
  }

  const trimCheck = validateTrimRange(
    inspection.durationSeconds,
    input.options.trimStartSeconds,
    input.options.trimEndSeconds,
  );
  if (!trimCheck.valid) {
    throw new Error(trimCheck.error ?? "Invalid trim range.");
  }

  const formatMeta = AUDIO_FORMAT_META[input.options.outputFormat];
  const encoders = await getAvailableEncoders(input.ffmpegPath);
  if (!encoders.has(formatMeta.encoder)) {
    throw new Error(
      `Output format ${formatMeta.label} is not supported by the installed FFmpeg build (missing encoder ${formatMeta.encoder}).`,
    );
  }

  const trimStart = input.options.trimStartSeconds ?? 0;
  const trimEnd = input.options.trimEndSeconds ?? inspection.durationSeconds;
  const targetDuration = Math.max(0.1, trimEnd - trimStart);

  // Build safe FFmpeg argument array (explicit audio stream mapping, -vn, no shell interpolation).
  const args: string[] = ["-y"];

  if (trimStart > 0) {
    args.push("-ss", trimStart.toFixed(3));
  }

  args.push("-i", input.videoPath);

  if (input.options.trimEndSeconds !== undefined) {
    args.push("-t", targetDuration.toFixed(3));
  }

  args.push("-map", `0:a:${streamIdx}`, "-map_metadata", "0", "-vn", "-sn", "-dn");
  args.push("-c:a", formatMeta.encoder);

  if (formatMeta.supportsBitrate) {
    args.push("-b:a", input.options.bitrate);
  }

  if (input.options.sampleRate) {
    args.push("-ar", String(input.options.sampleRate));
  }

  if (input.options.channels === "mono") {
    args.push("-ac", "1");
  } else if (input.options.channels === "stereo") {
    args.push("-ac", "2");
  }

  if (input.options.outputFormat === "m4a") {
    args.push("-f", "ipod", "-movflags", "+faststart");
  }

  args.push(input.outputPath);

  input.onProgress?.(20, `Extracting audio to ${formatMeta.label}...`);
  await runFfmpeg(args, {
    ffmpegPath: input.ffmpegPath,
    targetDurationSeconds: targetDuration,
    signal: input.signal,
    timeoutMs: 10 * 60 * 1000,
    onProgress: (pct) => {
      const mapped = 20 + Math.round(pct * 0.72);
      input.onProgress?.(Math.min(92, mapped), `Extracting audio... ${Math.round(pct)}%`);
    },
  });

  input.onProgress?.(95, "Verifying extracted audio output...");
  const verified = await validateAudioOutput(input.outputPath, {
    ffmpegPath: input.ffmpegPath,
    ffprobePath: input.ffprobePath,
    signal: input.signal,
  });

  input.onProgress?.(100, "Audio extracted successfully.");

  return {
    outputPath: input.outputPath,
    format: input.options.outputFormat,
    mimeType: formatMeta.mimeType,
    codec: verified.codec,
    durationSeconds: verified.durationSeconds > 0 ? verified.durationSeconds : targetDuration,
    sampleRate: verified.sampleRate,
    channels: verified.channels,
  };
}
