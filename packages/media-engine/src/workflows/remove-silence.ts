import fs from "node:fs/promises";
import path from "node:path";
import { AUDIO_FORMAT_META, type RemoveSilenceOptions } from "@convertonlinething/shared";
import { runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { validateAudioOutput } from "../audio/validation";

/**
 * Builds an FFmpeg `silenceremove` filter chain to trim leading/trailing silence
 * or strip all prolonged silent pauses from an audio recording.
 */
export function buildRemoveSilenceFilter(options: RemoveSilenceOptions): string {
  const th = `${options.thresholdDb.toFixed(1)}dB`;
  const dur = options.minSilenceSeconds.toFixed(2);
  if (options.mode === "trim-edges") {
    return `silenceremove=start_periods=1:start_duration=${dur}:start_threshold=${th},areverse,silenceremove=start_periods=1:start_duration=${dur}:start_threshold=${th},areverse`;
  }
  return `silenceremove=start_periods=1:start_duration=${dur}:start_threshold=${th}:stop_periods=-1:stop_duration=${dur}:stop_threshold=${th}`;
}

export function buildRemoveSilenceArgs(
  inputPath: string,
  outputPath: string,
  options: RemoveSilenceOptions,
): string[] {
  const meta = AUDIO_FORMAT_META[options.outputFormat];
  const filter = buildRemoveSilenceFilter(options);
  const args = ["-y", "-i", inputPath, "-map", "0:a:0", "-af", filter, "-vn", "-sn", "-dn", "-c:a", meta.encoder];
  if (meta.supportsBitrate) args.push("-b:a", "192k");
  if (options.outputFormat === "mp3") args.push("-id3v2_version", "3", "-write_id3v1", "1");
  else if (options.outputFormat === "m4a") args.push("-f", "ipod", "-movflags", "+faststart");
  args.push(outputPath);
  return args;
}

export interface RemoveSilenceResult {
  outputPath: string;
  format: RemoveSilenceOptions["outputFormat"];
  mimeType: string;
  extension: string;
  codec: string;
  originalDurationSeconds: number;
  durationSeconds: number;
  sampleRate?: number;
  channels?: number;
  warnings: string[];
}

export async function removeSilence(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: RemoveSilenceOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<RemoveSilenceResult> {
  const warnings: string[] = [];
  input.onProgress?.(10, "Inspecting audio stream...");

  const probe = await probeMedia(input.inputPath, { ffprobePath: input.ffprobePath });
  const aStream = (probe.streams ?? []).find((s) => s.codec_type === "audio");
  if (!aStream) {
    throw new Error("This file does not contain a usable audio stream.");
  }
  const originalDurationSeconds = Number(probe.format?.duration ?? 0);

  const meta = AUDIO_FORMAT_META[input.options.outputFormat];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${meta.extension}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${meta.extension}`);

  const args = buildRemoveSilenceArgs(input.inputPath, tempOutputPath, input.options);

  try {
    input.onProgress?.(30, "Removing silent sections...");
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      targetDurationSeconds: originalDurationSeconds > 0 ? originalDurationSeconds : undefined,
      signal: input.signal,
      timeoutMs: 10 * 60 * 1000,
      onProgress: (pct) => {
        const mapped = 30 + Math.round(pct * 0.62);
        input.onProgress?.(Math.min(92, mapped), `Removing silence... ${Math.round(pct)}%`);
      },
    });

    input.onProgress?.(95, "Validating processed audio...");
    const verified = await validateAudioOutput(tempOutputPath, {
      ffmpegPath: input.ffmpegPath,
      ffprobePath: input.ffprobePath,
      signal: input.signal,
    });

    if (verified.durationSeconds <= 0.05) {
      throw new Error(
        "All audio fell below the silence threshold. Try lowering the threshold (e.g., -45 dB).",
      );
    }

    if (originalDurationSeconds > 0 && Math.abs(originalDurationSeconds - verified.durationSeconds) < 0.05) {
      warnings.push("No prolonged silent sections exceeded your threshold settings.");
    }

    await fs.rename(tempOutputPath, finalOutputPath);
    input.onProgress?.(100, "Silence removal complete.");
    return {
      outputPath: finalOutputPath,
      format: input.options.outputFormat,
      mimeType: meta.mimeType,
      extension: meta.extension,
      codec: verified.codec,
      originalDurationSeconds,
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
