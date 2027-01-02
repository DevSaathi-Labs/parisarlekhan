import fs from "node:fs/promises";
import path from "node:path";
import {
  AUDIO_FORMAT_META,
  MERGE_AUDIO_MAX_COUNT,
  MERGE_AUDIO_MIN_COUNT,
  type MergeAudioOptions,
} from "@convertonlinething/shared";
import { runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { validateAudioOutput } from "../audio/validation";

/**
 * Builds a safe FFmpeg concat filtergraph that normalizes every input track
 * to 44100 Hz stereo fltp before joining (with optional explicit silence gaps).
 */
export function buildMergeAudioArgs(input: {
  audioPaths: string[];
  outputPath: string;
  options: MergeAudioOptions;
}): string[] {
  const { audioPaths, options } = input;
  const meta = AUDIO_FORMAT_META[options.outputFormat];
  const args: string[] = ["-y"];

  for (const p of audioPaths) {
    args.push("-i", p);
  }

  const filterParts: string[] = [];
  const concatInputs: string[] = [];
  for (let i = 0; i < audioPaths.length; i++) {
    filterParts.push(
      `[${i}:a:0]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo[a${i}]`,
    );
    concatInputs.push(`[a${i}]`);
    if (options.gapSeconds > 0 && i < audioPaths.length - 1) {
      filterParts.push(
        `anullsrc=r=44100:cl=stereo:d=${options.gapSeconds.toFixed(3)}[g${i}]`,
      );
      concatInputs.push(`[g${i}]`);
    }
  }

  const concatCount = concatInputs.length;
  const tail = options.normalize ? ",loudnorm=I=-14:TP=-1.5:LRA=11" : "";
  filterParts.push(`${concatInputs.join("")}concat=n=${concatCount}:v=0:a=1${tail}[out]`);

  args.push(
    "-filter_complex",
    filterParts.join(";"),
    "-map",
    "[out]",
    "-vn",
    "-sn",
    "-dn",
    "-c:a",
    meta.encoder,
  );
  if (meta.supportsBitrate) args.push("-b:a", "192k");
  if (options.outputFormat === "mp3") args.push("-id3v2_version", "3", "-write_id3v1", "1");
  else if (options.outputFormat === "m4a") args.push("-f", "ipod", "-movflags", "+faststart");
  args.push(input.outputPath);
  return args;
}

export interface MergeAudioResult {
  outputPath: string;
  format: MergeAudioOptions["outputFormat"];
  mimeType: string;
  extension: string;
  codec: string;
  durationSeconds: number;
  sampleRate?: number;
  channels?: number;
  warnings: string[];
}

export async function mergeAudio(input: {
  audioPaths: string[];
  outputDir: string;
  outputBaseName: string;
  options: MergeAudioOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<MergeAudioResult> {
  if (
    input.audioPaths.length < MERGE_AUDIO_MIN_COUNT ||
    input.audioPaths.length > MERGE_AUDIO_MAX_COUNT
  ) {
    throw new Error(
      `Provide between ${MERGE_AUDIO_MIN_COUNT} and ${MERGE_AUDIO_MAX_COUNT} audio files to merge.`,
    );
  }

  const warnings: string[] = [];
  input.onProgress?.(10, "Inspecting uploaded tracks...");

  let totalDuration = 0;
  for (let i = 0; i < input.audioPaths.length; i++) {
    const probe = await probeMedia(input.audioPaths[i], { ffprobePath: input.ffprobePath });
    const aStream = (probe.streams ?? []).find((s) => s.codec_type === "audio");
    if (!aStream) {
      throw new Error(`Track ${i + 1} does not contain a usable audio stream.`);
    }
    totalDuration += Number(probe.format?.duration ?? 0);
  }
  totalDuration += input.options.gapSeconds * Math.max(0, input.audioPaths.length - 1);

  const meta = AUDIO_FORMAT_META[input.options.outputFormat];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${meta.extension}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${meta.extension}`);

  const args = buildMergeAudioArgs({
    audioPaths: input.audioPaths,
    outputPath: tempOutputPath,
    options: input.options,
  });

  try {
    input.onProgress?.(30, `Merging ${input.audioPaths.length} tracks...`);
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      targetDurationSeconds: totalDuration > 0 ? totalDuration : undefined,
      signal: input.signal,
      timeoutMs: 15 * 60 * 1000,
      onProgress: (pct) => {
        const mapped = 30 + Math.round(pct * 0.62);
        input.onProgress?.(Math.min(92, mapped), `Merging audio... ${Math.round(pct)}%`);
      },
    });

    input.onProgress?.(95, "Validating merged audio...");
    const verified = await validateAudioOutput(tempOutputPath, {
      ffmpegPath: input.ffmpegPath,
      ffprobePath: input.ffprobePath,
      signal: input.signal,
    });

    await fs.rename(tempOutputPath, finalOutputPath);
    input.onProgress?.(100, "Audio merge complete.");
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
