import fs from "node:fs/promises";
import path from "node:path";
import {
  AUDIO_FORMAT_META,
  type ChangeAudioSpeedOptions,
} from "@convertonlinething/shared";
import { getAvailableFilters, runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { validateAudioOutput } from "../audio/validation";

/**
 * Builds a validated FFmpeg `atempo` filter chain where every stage lies inside [0.5, 2.0].
 * Preserves pitch cleanly across [0.25, 4.0].
 */
export function buildAtempoChain(speed: number): string {
  const clamped = Math.min(4, Math.max(0.25, speed));
  if (Math.abs(clamped - 1) < 1e-6) return "anull";

  const factors: number[] = [];
  let remaining = clamped;
  while (remaining > 2) {
    factors.push(2);
    remaining /= 2;
  }
  while (remaining < 0.5) {
    factors.push(0.5);
    remaining /= 0.5;
  }
  factors.push(Number(remaining.toFixed(4)));
  return factors.map((f) => `atempo=${f}`).join(",");
}

export function buildChangeAudioSpeedArgs(input: {
  inputPath: string;
  outputPath: string;
  sampleRate: number;
  options: ChangeAudioSpeedOptions;
}): string[] {
  const { options, sampleRate } = input;
  const meta = AUDIO_FORMAT_META[options.outputFormat];
  const filter = options.preservePitch
    ? buildAtempoChain(options.speed)
    : `asetrate=${Math.round(sampleRate * options.speed)},aresample=${sampleRate}`;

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
    filter,
    "-c:a",
    meta.encoder,
  ];

  if (meta.supportsBitrate) {
    args.push("-b:a", "192k");
  }
  if (options.outputFormat === "mp3") {
    args.push("-id3v2_version", "3", "-write_id3v1", "1");
  } else if (options.outputFormat === "m4a") {
    args.push("-f", "ipod", "-movflags", "+faststart");
  }
  args.push(input.outputPath);
  return args;
}

export interface ChangeAudioSpeedResult {
  outputPath: string;
  format: ChangeAudioSpeedOptions["outputFormat"];
  mimeType: string;
  extension: string;
  codec: string;
  durationSeconds: number;
  sampleRate?: number;
  channels?: number;
  warnings: string[];
}

export async function changeAudioSpeed(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: ChangeAudioSpeedOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<ChangeAudioSpeedResult> {
  const warnings: string[] = [];
  input.onProgress?.(10, "Inspecting source audio...");

  const probe = await probeMedia(input.inputPath, { ffprobePath: input.ffprobePath });
  const aStream = (probe.streams ?? []).find((s) => s.codec_type === "audio");
  if (!aStream) {
    throw new Error("This file does not contain a usable audio stream.");
  }

  const duration = Number(probe.format?.duration ?? 0);
  const sampleRate = aStream.sample_rate ? Number(aStream.sample_rate) : 44100;
  const targetDuration = duration > 0 ? duration / input.options.speed : undefined;

  if (input.options.preservePitch) {
    const filters = await getAvailableFilters(input.ffmpegPath);
    if (filters.size > 0 && !filters.has("atempo")) {
      throw new Error("Installed FFmpeg build is missing the required atempo filter.");
    }
  } else {
    warnings.push("Pitch preservation disabled; speed change shifts audio pitch proportionally.");
  }

  const meta = AUDIO_FORMAT_META[input.options.outputFormat];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${meta.extension}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${meta.extension}`);

  const args = buildChangeAudioSpeedArgs({
    inputPath: input.inputPath,
    outputPath: tempOutputPath,
    sampleRate,
    options: input.options,
  });

  try {
    input.onProgress?.(25, `Adjusting audio speed (${input.options.speed}×)...`);
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      targetDurationSeconds: targetDuration,
      signal: input.signal,
      timeoutMs: 10 * 60 * 1000,
      onProgress: (pct) => {
        const mapped = 25 + Math.round(pct * 0.67);
        input.onProgress?.(Math.min(92, mapped), `Processing audio... ${Math.round(pct)}%`);
      },
    });

    input.onProgress?.(95, "Validating output audio...");
    const verified = await validateAudioOutput(tempOutputPath, {
      ffmpegPath: input.ffmpegPath,
      ffprobePath: input.ffprobePath,
      signal: input.signal,
    });

    await fs.rename(tempOutputPath, finalOutputPath);
    input.onProgress?.(100, "Audio speed updated.");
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
