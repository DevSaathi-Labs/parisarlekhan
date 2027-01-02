import fs from "node:fs/promises";
import path from "node:path";
import {
  AUDIO_FORMAT_META,
  resolveNoiseReductionParams,
  type RemoveNoiseOptions,
} from "@convertonlinething/shared";
import { getAvailableFilters, runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { validateAudioOutput } from "../audio/validation";

/**
 * Builds safe FFmpeg `afftdn` (FFT denoiser) argument array.
 * Uses DSP filtering only (no fake AI speech separation claims).
 */
export function buildRemoveNoiseArgs(input: {
  inputPath: string;
  outputPath: string;
  options: RemoveNoiseOptions;
}): string[] {
  const { nr, nf } = resolveNoiseReductionParams(input.options);
  const meta = AUDIO_FORMAT_META[input.options.outputFormat];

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
    `afftdn=nr=${nr}:nf=${nf}:tn=1`,
    "-c:a",
    meta.encoder,
  ];
  if (meta.supportsBitrate) args.push("-b:a", "192k");
  if (input.options.outputFormat === "mp3") args.push("-id3v2_version", "3", "-write_id3v1", "1");
  else if (input.options.outputFormat === "m4a") args.push("-f", "ipod", "-movflags", "+faststart");
  args.push(input.outputPath);
  return args;
}

export interface RemoveNoiseResult {
  outputPath: string;
  format: RemoveNoiseOptions["outputFormat"];
  mimeType: string;
  extension: string;
  codec: string;
  durationSeconds: number;
  sampleRate?: number;
  channels?: number;
  warnings: string[];
}

export async function removeNoise(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: RemoveNoiseOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<RemoveNoiseResult> {
  const warnings: string[] = [
    "Uses FFmpeg FFT denoising (afftdn). Strong reduction can introduce subtle artifacts on heavy noise.",
  ];
  input.onProgress?.(10, "Inspecting source audio...");

  const probe = await probeMedia(input.inputPath, { ffprobePath: input.ffprobePath });
  const aStream = (probe.streams ?? []).find((s) => s.codec_type === "audio");
  if (!aStream) {
    throw new Error("This file does not contain a usable audio stream.");
  }
  const duration = Number(probe.format?.duration ?? 0);

  const filters = await getAvailableFilters(input.ffmpegPath);
  if (filters.size > 0 && !filters.has("afftdn")) {
    throw new Error("Installed FFmpeg build is missing the required afftdn noise-reduction filter.");
  }

  const meta = AUDIO_FORMAT_META[input.options.outputFormat];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${meta.extension}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${meta.extension}`);

  const args = buildRemoveNoiseArgs({
    inputPath: input.inputPath,
    outputPath: tempOutputPath,
    options: input.options,
  });

  try {
    input.onProgress?.(30, `Reducing noise (${input.options.preset})...`);
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      targetDurationSeconds: duration > 0 ? duration : undefined,
      signal: input.signal,
      timeoutMs: 10 * 60 * 1000,
      onProgress: (pct) => {
        const mapped = 30 + Math.round(pct * 0.62);
        input.onProgress?.(Math.min(92, mapped), `Denoising audio... ${Math.round(pct)}%`);
      },
    });

    input.onProgress?.(95, "Validating denoised audio...");
    const verified = await validateAudioOutput(tempOutputPath, {
      ffmpegPath: input.ffmpegPath,
      ffprobePath: input.ffprobePath,
      signal: input.signal,
    });

    await fs.rename(tempOutputPath, finalOutputPath);
    input.onProgress?.(100, "Noise reduction complete.");
    return {
      outputPath: finalOutputPath,
      format: input.options.outputFormat,
      mimeType: meta.mimeType,
      extension: meta.extension,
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
