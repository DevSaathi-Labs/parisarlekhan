import fs from "node:fs/promises";
import path from "node:path";
import {
  AUDIO_FORMAT_STRATEGIES,
  resolveCompressBitrateKbps,
  type AudioCompressFormat,
  type CompressAudioOptions,
} from "@convertonlinething/shared";
import { getAvailableEncoders, getAvailableMuxers, runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { validateAudioOutput } from "../audio/validation";

export function buildCompressAudioArgs(input: {
  inputPath: string;
  outputPath: string;
  options: CompressAudioOptions;
}): string[] {
  const { options } = input;
  const strat = AUDIO_FORMAT_STRATEGIES[options.outputFormat];
  const bitrateKbps = resolveCompressBitrateKbps(
    options.preset,
    options.outputFormat,
    options.customBitrateKbps,
  );

  const args: string[] = [
    "-y",
    "-i",
    input.inputPath,
    "-map",
    "0:a:0",
    ...(options.preserveMetadata ? ["-map_metadata", "0"] : ["-map_metadata", "-1"]),
    "-vn",
    "-sn",
    "-dn",
    "-c:a",
    strat.encoder,
    "-b:a",
    `${bitrateKbps}k`,
  ];

  if (options.sampleRate !== "source") {
    args.push("-ar", options.sampleRate);
  }
  if (options.channels === "mono") {
    args.push("-ac", "1");
  } else if (options.channels === "stereo") {
    args.push("-ac", "2");
  }

  if (options.outputFormat === "mp3") {
    args.push("-id3v2_version", "3", "-write_id3v1", "1");
  } else if (options.outputFormat === "m4a") {
    args.push("-movflags", "+faststart");
  }

  args.push("-f", strat.muxer, input.outputPath);
  return args;
}

export interface CompressAudioResult {
  outputPath: string;
  format: AudioCompressFormat;
  mimeType: string;
  extension: string;
  codec: string;
  inputSizeBytes: number;
  outputSizeBytes: number;
  bitrateKbps: number;
  durationSeconds: number;
  sampleRate?: number;
  channels?: number;
  warnings: string[];
}

export async function compressAudio(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: CompressAudioOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<CompressAudioResult> {
  const warnings: string[] = [];
  const inputStat = await fs.stat(input.inputPath);
  const strat = AUDIO_FORMAT_STRATEGIES[input.options.outputFormat];
  const bitrateKbps = resolveCompressBitrateKbps(
    input.options.preset,
    input.options.outputFormat,
    input.options.customBitrateKbps,
  );

  input.onProgress?.(10, "Inspecting source audio...");
  const probe = await probeMedia(input.inputPath, { ffprobePath: input.ffprobePath });
  const aStream = (probe.streams ?? []).find((s) => s.codec_type === "audio");
  if (!aStream) {
    throw new Error("This file does not contain a usable audio stream.");
  }

  const duration = Number(probe.format?.duration ?? 0);
  const [encSet, muxSet] = await Promise.all([
    getAvailableEncoders(input.ffmpegPath),
    getAvailableMuxers(input.ffmpegPath),
  ]);
  if (!encSet.has(strat.encoder) || !muxSet.has(strat.muxer)) {
    throw new Error(
      `Target format ${strat.label} is not supported by the installed FFmpeg build.`,
    );
  }

  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${strat.extension}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${strat.extension}`);
  const args = buildCompressAudioArgs({
    inputPath: input.inputPath,
    outputPath: tempOutputPath,
    options: input.options,
  });

  try {
    input.onProgress?.(25, `Compressing to ${strat.label} (${bitrateKbps} kbps)...`);
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      targetDurationSeconds: duration > 0 ? duration : undefined,
      signal: input.signal,
      timeoutMs: 10 * 60 * 1000,
      onProgress: (pct) => {
        const mapped = 25 + Math.round(pct * 0.67);
        input.onProgress?.(Math.min(92, mapped), `Compressing audio... ${Math.round(pct)}%`);
      },
    });

    input.onProgress?.(95, "Validating compressed audio...");
    const verified = await validateAudioOutput(tempOutputPath, {
      ffmpegPath: input.ffmpegPath,
      ffprobePath: input.ffprobePath,
      signal: input.signal,
    });

    await fs.rename(tempOutputPath, finalOutputPath);
    if (verified.sizeBytes >= inputStat.size) {
      warnings.push(
        "The output file is larger than or equal to the original. Try a lower bitrate or Opus format for smaller size.",
      );
    }

    input.onProgress?.(100, "Compression complete.");
    return {
      outputPath: finalOutputPath,
      format: input.options.outputFormat,
      mimeType: strat.mimeType,
      extension: strat.extension,
      codec: verified.codec,
      inputSizeBytes: inputStat.size,
      outputSizeBytes: verified.sizeBytes,
      bitrateKbps,
      durationSeconds: verified.durationSeconds,
      sampleRate: verified.sampleRate,
      channels: verified.channels,
      warnings,
    };
  } catch (err) {
    await fs.rm(tempOutputPath, { force: true });
    throw err;
  }
}
