import {
  AUDIO_FORMAT_STRATEGIES,
  AUDIO_TARGET_FORMATS,
  VIDEO_FORMAT_STRATEGIES,
  VIDEO_TARGET_FORMATS,
  type AudioTargetFormat,
  type ConvertAudioOptions,
  type ConvertVideoOptions,
  type VideoQualityPreset,
  type VideoResolutionPreset,
  type VideoTargetFormat,
} from "@convertonlinething/shared";
import { getAvailableEncoders, getAvailableMuxers, runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { validateAudioOutput } from "../audio/validation";

const H264_CRF: Record<VideoQualityPreset, number> = {
  smaller: 28,
  balanced: 23,
  higher: 18,
};

const VP9_CRF: Record<VideoQualityPreset, number> = {
  smaller: 36,
  balanced: 31,
  higher: 24,
};

const RESOLUTION_HEIGHT: Record<Exclude<VideoResolutionPreset, "source">, number> = {
  "1080p": 1080,
  "720p": 720,
  "480p": 480,
};

export async function detectMediaConversionCapabilities(ffmpegPath?: string): Promise<{
  audioConvertFormats: AudioTargetFormat[];
  videoConvertFormats: VideoTargetFormat[];
  encoders: Record<string, boolean>;
  muxers: Record<string, boolean>;
}> {
  const [encSet, muxSet] = await Promise.all([
    getAvailableEncoders(ffmpegPath),
    getAvailableMuxers(ffmpegPath),
  ]);

  const encoders: Record<string, boolean> = {};
  const muxers: Record<string, boolean> = {};
  const audioConvertFormats: AudioTargetFormat[] = [];
  const videoConvertFormats: VideoTargetFormat[] = [];

  for (const fmt of AUDIO_TARGET_FORMATS) {
    const strat = AUDIO_FORMAT_STRATEGIES[fmt];
    const hasEnc = encSet.has(strat.encoder);
    const hasMux = muxSet.has(strat.muxer);
    encoders[strat.encoder] = hasEnc;
    muxers[strat.muxer] = hasMux;
    if (hasEnc && hasMux) audioConvertFormats.push(fmt);
  }

  for (const fmt of VIDEO_TARGET_FORMATS) {
    const strat = VIDEO_FORMAT_STRATEGIES[fmt];
    const hasV = encSet.has(strat.videoEncoder);
    const hasA = encSet.has(strat.audioEncoder);
    const hasM = muxSet.has(strat.muxer);
    encoders[strat.videoEncoder] = hasV;
    encoders[strat.audioEncoder] = hasA;
    muxers[strat.muxer] = hasM;
    if (hasV && hasA && hasM) videoConvertFormats.push(fmt);
  }

  return { audioConvertFormats, videoConvertFormats, encoders, muxers };
}

export interface ConvertVideoResult {
  outputPath: string;
  format: VideoTargetFormat;
  mimeType: string;
  durationSeconds: number;
  width?: number;
  height?: number;
  warnings: string[];
}

export async function convertVideo(input: {
  inputPath: string;
  outputPath: string;
  options: ConvertVideoOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<ConvertVideoResult> {
  const strat = VIDEO_FORMAT_STRATEGIES[input.options.targetFormat];
  const warnings: string[] = [];

  input.onProgress?.(8, "Inspecting source video...");
  const probe = await probeMedia(input.inputPath, { ffprobePath: input.ffprobePath });
  const streams = probe.streams ?? [];
  const videoStream = streams.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic);
  if (!videoStream) {
    throw new Error("No valid video stream found in the uploaded file.");
  }
  const hasAudio = streams.some((s) => s.codec_type === "audio");
  const hasSubs = streams.some((s) => s.codec_type === "subtitle");
  const durationSeconds = Number(probe.format?.duration ?? 0);

  const [encSet, muxSet] = await Promise.all([
    getAvailableEncoders(input.ffmpegPath),
    getAvailableMuxers(input.ffmpegPath),
  ]);
  if (!encSet.has(strat.videoEncoder) || !encSet.has(strat.audioEncoder) || !muxSet.has(strat.muxer)) {
    throw new Error(
      `Target format ${strat.label} is not supported by the installed FFmpeg build.`,
    );
  }

  // Safe stream mapping: map primary video, optional primary audio, and preserve subtitles only when supported.
  const args: string[] = ["-y", "-i", input.inputPath, "-map", "0:v:0", "-map", "0:a:0?"];
  if (hasSubs) {
    if (strat.preservesSubtitles && input.options.preserveSubtitles) {
      args.push("-map", "0:s?", "-c:s", "copy");
    } else {
      warnings.push(
        strat.preservesSubtitles
          ? "Subtitle streams were omitted because subtitle preservation was disabled."
          : `Subtitle streams were omitted because ${strat.id.toUpperCase()} does not preserve arbitrary subtitles safely.`,
      );
    }
  }

  // Resolution preset: never upscale when source is already smaller.
  if (input.options.resolution !== "source") {
    const targetH = RESOLUTION_HEIGHT[input.options.resolution];
    const srcH = videoStream.height ?? 0;
    if (srcH > 0 && srcH <= targetH) {
      warnings.push(
        `Source height (${srcH}px) is already at or below ${input.options.resolution}; no upscaling was applied.`,
      );
    } else {
      // Ensure even dimensions for yuv420p codecs.
      args.push("-vf", `scale=-2:'min(${targetH},ih)'`);
    }
  }

  args.push("-c:v", strat.videoEncoder);
  if (strat.videoEncoder === "libx264") {
    args.push("-crf", String(H264_CRF[input.options.quality]), "-preset", "medium", "-pix_fmt", "yuv420p");
  } else if (strat.videoEncoder === "libvpx-vp9") {
    args.push("-crf", String(VP9_CRF[input.options.quality]), "-b:v", "0", "-pix_fmt", "yuv420p");
  } else {
    args.push("-q:v", input.options.quality === "higher" ? "3" : input.options.quality === "smaller" ? "8" : "5");
  }

  if (hasAudio) {
    args.push("-c:a", strat.audioEncoder);
    if (strat.audioEncoder === "aac" || strat.audioEncoder === "libmp3lame" || strat.audioEncoder === "libopus") {
      const aBitrate = input.options.quality === "higher" ? "192k" : input.options.quality === "smaller" ? "96k" : "128k";
      args.push("-b:a", aBitrate);
    }
  }

  if (strat.id === "mp4" || strat.id === "mov") {
    args.push("-movflags", "+faststart");
  }

  args.push("-f", strat.muxer, input.outputPath);

  input.onProgress?.(20, `Converting to ${strat.label}...`);
  await runFfmpeg(args, {
    ffmpegPath: input.ffmpegPath,
    targetDurationSeconds: durationSeconds > 0 ? durationSeconds : undefined,
    signal: input.signal,
    timeoutMs: 15 * 60 * 1000,
    onProgress: (pct) => {
      const mapped = 20 + Math.round(pct * 0.72);
      input.onProgress?.(Math.min(92, mapped), `Converting video... ${Math.round(pct)}%`);
    },
  });

  input.onProgress?.(95, "Verifying converted video...");
  const verified = await probeMedia(input.outputPath, { ffprobePath: input.ffprobePath });
  const outVideo = verified.streams?.find((s) => s.codec_type === "video");
  if (!outVideo) {
    throw new Error("Output verification failed: converted file is missing a video stream.");
  }

  const outDur = Number(verified.format?.duration ?? durationSeconds);
  input.onProgress?.(100, "Video conversion complete.");
  return {
    outputPath: input.outputPath,
    format: strat.id,
    mimeType: strat.mimeType,
    durationSeconds: Number.isFinite(outDur) ? outDur : 0,
    width: outVideo.width,
    height: outVideo.height,
    warnings,
  };
}

export interface ConvertAudioResult {
  outputPath: string;
  format: AudioTargetFormat;
  mimeType: string;
  codec: string;
  durationSeconds: number;
  sampleRate?: number;
  channels?: number;
  warnings: string[];
}

export async function convertAudio(input: {
  inputPath: string;
  outputPath: string;
  options: ConvertAudioOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<ConvertAudioResult> {
  const strat = AUDIO_FORMAT_STRATEGIES[input.options.targetFormat];
  const warnings: string[] = [];

  input.onProgress?.(8, "Inspecting source audio...");
  const probe = await probeMedia(input.inputPath, { ffprobePath: input.ffprobePath });
  const audioStream = probe.streams?.find((s) => s.codec_type === "audio");
  if (!audioStream) {
    throw new Error("No valid audio stream found in the uploaded file.");
  }
  const durationSeconds = Number(probe.format?.duration ?? 0);

  const [encSet, muxSet] = await Promise.all([
    getAvailableEncoders(input.ffmpegPath),
    getAvailableMuxers(input.ffmpegPath),
  ]);
  if (!encSet.has(strat.encoder) || !muxSet.has(strat.muxer)) {
    throw new Error(
      `Target format ${strat.label} is not supported by the installed FFmpeg build.`,
    );
  }

  if (strat.id === "m4r" && durationSeconds > 40) {
    warnings.push(
      `This audio is ${durationSeconds.toFixed(1)}s long. iPhone M4R ringtones are typically limited to 30–40 seconds.`,
    );
  } else if (strat.id === "amr") {
    warnings.push("AMR uses 8 kHz mono speech compression; music fidelity will be reduced.");
  }

  const args: string[] = [
    "-y",
    "-i",
    input.inputPath,
    "-map",
    "0:a:0",
    "-map_metadata",
    "0",
    "-vn",
    "-c:a",
    strat.encoder,
  ];

  if (strat.fixedBitrate) {
    args.push("-b:a", strat.fixedBitrate);
  } else if (strat.supportsBitrate) {
    let targetBitrate: string = input.options.bitrate;
    if (strat.id === "ogg") {
      const effectiveSampleRate =
        input.options.sampleRate ?? Number(audioStream.sample_rate ?? 44100);
      const effectiveChannels =
        input.options.channels === "mono"
          ? 1
          : input.options.channels === "stereo"
            ? 2
            : Number(audioStream.channels ?? 2);
      const requestedKbps = Number.parseInt(targetBitrate, 10);
      if (effectiveSampleRate <= 24000 && effectiveChannels === 1 && requestedKbps > 64) {
        targetBitrate = "64k";
        warnings.push(
          "Vorbis bitrate was automatically capped to 64k for low-sample-rate mono audio compatibility.",
        );
      } else if (effectiveSampleRate <= 32000 && effectiveChannels === 1 && requestedKbps > 128) {
        targetBitrate = "128k";
        warnings.push(
          "Vorbis bitrate was automatically capped to 128k for mono audio compatibility.",
        );
      }
    }
    args.push("-b:a", targetBitrate);
  }

  if (strat.fixedSampleRate) {
    args.push("-ar", String(strat.fixedSampleRate));
  } else if (strat.supportsSampleRate && input.options.sampleRate) {
    args.push("-ar", String(input.options.sampleRate));
  }

  if (strat.fixedChannels) {
    args.push("-ac", String(strat.fixedChannels));
  } else if (strat.supportsChannels) {
    if (input.options.channels === "mono") args.push("-ac", "1");
    else if (input.options.channels === "stereo") args.push("-ac", "2");
  }

  if (strat.id === "mp3") {
    args.push("-id3v2_version", "3", "-write_id3v1", "1");
  } else if (strat.id === "m4a" || strat.id === "m4r" || strat.id === "alac") {
    args.push("-movflags", "+faststart");
  }

  args.push("-f", strat.muxer, input.outputPath);

  input.onProgress?.(20, `Converting to ${strat.label}...`);
  await runFfmpeg(args, {
    ffmpegPath: input.ffmpegPath,
    targetDurationSeconds: durationSeconds > 0 ? durationSeconds : undefined,
    signal: input.signal,
    timeoutMs: 10 * 60 * 1000,
    onProgress: (pct) => {
      const mapped = 20 + Math.round(pct * 0.72);
      input.onProgress?.(Math.min(92, mapped), `Converting audio... ${Math.round(pct)}%`);
    },
  });

  input.onProgress?.(95, "Verifying converted audio...");
  const verified = await validateAudioOutput(input.outputPath, {
    ffmpegPath: input.ffmpegPath,
    ffprobePath: input.ffprobePath,
    signal: input.signal,
  });

  input.onProgress?.(100, "Audio conversion complete.");
  return {
    outputPath: input.outputPath,
    format: strat.id,
    mimeType: strat.mimeType,
    codec: verified.codec,
    durationSeconds: verified.durationSeconds || durationSeconds,
    sampleRate: verified.sampleRate,
    channels: verified.channels,
    warnings,
  };
}
