import fs from "node:fs/promises";
import path from "node:path";
import { AUDIO_FORMAT_META, type CutAudioOptions } from "@convertonlinething/shared";
import { runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { validateAudioOutput } from "../audio/validation";

export function buildCutAudioArgs(input: {
  inputPath: string;
  outputPath: string;
  options: CutAudioOptions;
}): string[] {
  const { startSeconds, endSeconds, mode, outputFormat } = input.options;
  const meta = AUDIO_FORMAT_META[outputFormat];

  if (mode === "fast") {
    return [
      "-y",
      "-ss",
      startSeconds.toFixed(3),
      "-to",
      endSeconds.toFixed(3),
      "-i",
      input.inputPath,
      "-map",
      "0:a:0",
      "-map_metadata",
      "0",
      "-vn",
      "-sn",
      "-dn",
      "-c:a",
      "copy",
      input.outputPath,
    ];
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
    "-sn",
    "-dn",
    "-af",
    `atrim=start=${startSeconds.toFixed(3)}:end=${endSeconds.toFixed(3)},asetpts=PTS-STARTPTS`,
    "-c:a",
    meta.encoder,
  ];
  if (meta.supportsBitrate) args.push("-b:a", "192k");
  if (outputFormat === "mp3") args.push("-id3v2_version", "3", "-write_id3v1", "1");
  else if (outputFormat === "m4a") args.push("-f", "ipod", "-movflags", "+faststart");
  args.push(input.outputPath);
  return args;
}

export interface CutAudioResult {
  outputPath: string;
  format: CutAudioOptions["outputFormat"];
  mimeType: string;
  extension: string;
  codec: string;
  durationSeconds: number;
  sampleRate?: number;
  channels?: number;
  warnings: string[];
}

export async function cutAudio(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: CutAudioOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<CutAudioResult> {
  const warnings: string[] = [];
  input.onProgress?.(10, "Inspecting source audio...");

  const probe = await probeMedia(input.inputPath, { ffprobePath: input.ffprobePath });
  const aStream = (probe.streams ?? []).find((s) => s.codec_type === "audio");
  if (!aStream) {
    throw new Error("This file does not contain a usable audio stream.");
  }

  const duration = Number(probe.format?.duration ?? 0);
  if (input.options.endSeconds <= input.options.startSeconds) {
    throw new Error("End time must be greater than start time.");
  }
  if (duration > 0 && input.options.endSeconds > duration + 0.05) {
    throw new Error(
      `End time (${input.options.endSeconds.toFixed(2)}s) exceeds audio duration (${duration.toFixed(2)}s).`,
    );
  }

  const meta = AUDIO_FORMAT_META[input.options.outputFormat];
  const ext = input.options.mode === "fast" ? path.extname(input.inputPath) || meta.extension : meta.extension;
  const targetDuration = input.options.endSeconds - input.options.startSeconds;
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${ext}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${ext}`);

  if (input.options.mode === "fast") {
    warnings.push("Fast copy mode trims on packet boundaries and may differ slightly from exact timestamps.");
  }

  const args = buildCutAudioArgs({
    inputPath: input.inputPath,
    outputPath: tempOutputPath,
    options: input.options,
  });

  try {
    input.onProgress?.(30, `Trimming audio (${targetDuration.toFixed(2)}s)...`);
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      targetDurationSeconds: targetDuration,
      signal: input.signal,
      timeoutMs: 10 * 60 * 1000,
      onProgress: (pct) => {
        const mapped = 30 + Math.round(pct * 0.62);
        input.onProgress?.(Math.min(92, mapped), `Trimming audio... ${Math.round(pct)}%`);
      },
    });

    input.onProgress?.(95, "Validating trimmed audio...");
    const verified = await validateAudioOutput(tempOutputPath, {
      ffmpegPath: input.ffmpegPath,
      ffprobePath: input.ffprobePath,
      signal: input.signal,
    });

    await fs.rename(tempOutputPath, finalOutputPath);
    input.onProgress?.(100, "Audio trimmed.");
    return {
      outputPath: finalOutputPath,
      format: input.options.outputFormat,
      mimeType: meta.mimeType,
      extension: ext,
      codec: verified.codec,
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
