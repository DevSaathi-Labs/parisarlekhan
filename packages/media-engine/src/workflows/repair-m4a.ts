import fs from "node:fs/promises";
import path from "node:path";
import type { RepairM4aOptions } from "@convertonlinething/shared";
import { runFfmpeg } from "../ffmpeg/runner";
import { validateAudioOutput } from "../audio/validation";

export function buildRemuxM4aArgs(inputPath: string, outputPath: string): string[] {
  return [
    "-y",
    "-fflags",
    "+genpts+igndts",
    "-i",
    inputPath,
    "-map",
    "0:a:0",
    "-map_metadata",
    "0",
    "-vn",
    "-sn",
    "-dn",
    "-c:a",
    "copy",
    "-movflags",
    "+faststart",
    "-f",
    "ipod",
    outputPath,
  ];
}

export function buildReencodeM4aArgs(inputPath: string, outputPath: string): string[] {
  return [
    "-y",
    "-err_detect",
    "ignore_err",
    "-fflags",
    "+genpts+igndts+discardcorrupt",
    "-i",
    inputPath,
    "-map",
    "0:a:0",
    "-map_metadata",
    "0",
    "-vn",
    "-sn",
    "-dn",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-movflags",
    "+faststart",
    "-f",
    "ipod",
    outputPath,
  ];
}

export interface RepairM4aResult {
  outputPath: string;
  format: "m4a";
  mimeType: string;
  extension: string;
  codec: string;
  durationSeconds: number;
  sampleRate?: number;
  channels?: number;
  strategy: "remux" | "reencode";
  warnings: string[];
}

export async function repairM4a(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: RepairM4aOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<RepairM4aResult> {
  const warnings: string[] = [];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp.m4a`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}.m4a`);

  // Strategy A: Attempt lossless container remux first (preserves original audio packets).
  try {
    input.onProgress?.(20, "Strategy A: Rebuilding M4A container (lossless remux)...");
    await runFfmpeg(buildRemuxM4aArgs(input.inputPath, tempOutputPath), {
      ffmpegPath: input.ffmpegPath,
      signal: input.signal,
      timeoutMs: 5 * 60 * 1000,
    });

    const verified = await validateAudioOutput(tempOutputPath, {
      ffmpegPath: input.ffmpegPath,
      ffprobePath: input.ffprobePath,
      signal: input.signal,
    });

    await fs.rename(tempOutputPath, finalOutputPath);
    warnings.push("Container rebuilt via lossless stream remux (original audio packets preserved).");
    input.onProgress?.(100, "M4A container rebuilt.");
    return {
      outputPath: finalOutputPath,
      format: "m4a",
      mimeType: "audio/mp4",
      extension: ".m4a",
      codec: verified.codec,
      durationSeconds: verified.durationSeconds,
      sampleRate: verified.sampleRate,
      channels: verified.channels,
      strategy: "remux",
      warnings,
    };
  } catch {
    await fs.rm(tempOutputPath, { force: true });
    if (!input.options.allowReencode) {
      throw new Error(
        "Lossless M4A remux could not recover this file. Enable fallback re-encoding or check if the file is unrecoverably corrupted.",
      );
    }
  }

  // Strategy B: Decode readable packets ignoring errors and write a fresh AAC M4A container.
  try {
    input.onProgress?.(55, "Strategy B: Recovering readable audio into a fresh M4A...");
    await runFfmpeg(buildReencodeM4aArgs(input.inputPath, tempOutputPath), {
      ffmpegPath: input.ffmpegPath,
      signal: input.signal,
      timeoutMs: 10 * 60 * 1000,
    });

    const verified = await validateAudioOutput(tempOutputPath, {
      ffmpegPath: input.ffmpegPath,
      ffprobePath: input.ffprobePath,
      signal: input.signal,
    });

    await fs.rename(tempOutputPath, finalOutputPath);
    warnings.push(
      "Lossless remux failed; recovered readable audio into a fresh AAC M4A container. Some damaged sections may have been skipped.",
    );
    input.onProgress?.(100, "Audio recovered into fresh M4A.");
    return {
      outputPath: finalOutputPath,
      format: "m4a",
      mimeType: "audio/mp4",
      extension: ".m4a",
      codec: verified.codec,
      durationSeconds: verified.durationSeconds,
      sampleRate: verified.sampleRate,
      channels: verified.channels,
      strategy: "reencode",
      warnings,
    };
  } catch {
    await fs.rm(tempOutputPath, { force: true });
    throw new Error(
      "Could not recover playable audio from this M4A file. Critical container or audio data may be missing or unrecoverably corrupted.",
    );
  }
}
