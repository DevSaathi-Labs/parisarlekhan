import fs from "node:fs/promises";
import path from "node:path";
import {
  ADD_TRANSITION_MAX_COUNT,
  AUDIO_FORMAT_META,
  type AddTransitionOptions,
} from "@convertonlinething/shared";
import { runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { validateAudioOutput } from "../audio/validation";

/**
 * Builds a safe FFmpeg command for single-track fade-in/out/both (`afade`)
 * or consecutive multi-track crossfade (`acrossfade`).
 * Never uses stream copy because audio samples are filtered.
 */
export function buildAddTransitionArgs(input: {
  audioPaths: string[];
  durationsSeconds: number[];
  outputPath: string;
  options: AddTransitionOptions;
}): string[] {
  const { audioPaths, durationsSeconds, options } = input;
  const meta = AUDIO_FORMAT_META[options.outputFormat];
  const args: string[] = ["-y"];

  for (const p of audioPaths) {
    args.push("-i", p);
  }

  if (options.mode === "crossfade") {
    if (audioPaths.length < 2) {
      throw new Error("Crossfade requires at least 2 audio clips.");
    }
    const minClip = Math.min(...durationsSeconds.filter((d) => d > 0));
    const maxAllowed = Number.isFinite(minClip) ? Math.max(0.1, minClip - 0.05) : options.crossfadeSeconds;
    if (options.crossfadeSeconds > maxAllowed) {
      throw new Error(
        `Crossfade duration (${options.crossfadeSeconds.toFixed(1)}s) exceeds the shortest clip length (${minClip.toFixed(2)}s).`,
      );
    }

    const filterParts: string[] = [];
    for (let i = 0; i < audioPaths.length; i++) {
      filterParts.push(
        `[${i}:a:0]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo[a${i}]`,
      );
    }

    let prevLabel = "a0";
    for (let i = 1; i < audioPaths.length; i++) {
      const nextLabel = i === audioPaths.length - 1 ? "out" : `x${i}`;
      filterParts.push(
        `[${prevLabel}][a${i}]acrossfade=d=${options.crossfadeSeconds.toFixed(3)}:c1=${options.curve}:c2=${options.curve}[${nextLabel}]`,
      );
      prevLabel = nextLabel;
    }

    args.push(
      "-filter_complex",
      filterParts.join(";"),
      "-map",
      "[out]",
    );
  } else {
    const duration = durationsSeconds[0] ?? 0;
    const filters: string[] = ["aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo"];

    if (options.mode === "fade-in" || options.mode === "fade-both") {
      if (duration > 0 && options.fadeInSeconds > duration) {
        throw new Error(
          `Fade-in duration (${options.fadeInSeconds.toFixed(1)}s) exceeds audio duration (${duration.toFixed(2)}s).`,
        );
      }
      filters.push(`afade=t=in:st=0:d=${options.fadeInSeconds.toFixed(3)}:curve=${options.curve}`);
    }

    if (options.mode === "fade-out" || options.mode === "fade-both") {
      if (duration <= 0) {
        throw new Error("Could not determine audio duration for fade-out placement.");
      }
      if (options.fadeOutSeconds > duration) {
        throw new Error(
          `Fade-out duration (${options.fadeOutSeconds.toFixed(1)}s) exceeds audio duration (${duration.toFixed(2)}s).`,
        );
      }
      const startOut = Math.max(0, duration - options.fadeOutSeconds);
      filters.push(
        `afade=t=out:st=${startOut.toFixed(3)}:d=${options.fadeOutSeconds.toFixed(3)}:curve=${options.curve}`,
      );
    }

    if (
      options.mode === "fade-both" &&
      duration > 0 &&
      options.fadeInSeconds + options.fadeOutSeconds > duration
    ) {
      throw new Error(
        `Combined fade-in (${options.fadeInSeconds.toFixed(1)}s) and fade-out (${options.fadeOutSeconds.toFixed(1)}s) exceed audio duration (${duration.toFixed(2)}s).`,
      );
    }

    args.push("-map", "0:a:0", "-af", filters.join(","));
  }

  args.push("-vn", "-sn", "-dn", "-c:a", meta.encoder);
  if (meta.supportsBitrate) args.push("-b:a", "192k");
  if (options.outputFormat === "mp3") args.push("-id3v2_version", "3", "-write_id3v1", "1");
  else if (options.outputFormat === "m4a") args.push("-f", "ipod", "-movflags", "+faststart");
  args.push(input.outputPath);
  return args;
}

export interface AddTransitionResult {
  outputPath: string;
  format: AddTransitionOptions["outputFormat"];
  mimeType: string;
  extension: string;
  codec: string;
  durationSeconds: number;
  sampleRate?: number;
  channels?: number;
  warnings: string[];
}

export async function addTransition(input: {
  audioPaths: string[];
  outputDir: string;
  outputBaseName: string;
  options: AddTransitionOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<AddTransitionResult> {
  if (input.audioPaths.length === 0 || input.audioPaths.length > ADD_TRANSITION_MAX_COUNT) {
    throw new Error(`Upload between 1 and ${ADD_TRANSITION_MAX_COUNT} audio files.`);
  }

  if (input.options.mode === "crossfade" && input.audioPaths.length < 2) {
    throw new Error("Crossfade requires at least 2 audio clips.");
  }

  const warnings: string[] = [];
  input.onProgress?.(10, "Inspecting audio durations...");

  const durations: number[] = [];
  for (let i = 0; i < input.audioPaths.length; i++) {
    const probe = await probeMedia(input.audioPaths[i], { ffprobePath: input.ffprobePath });
    const aStream = (probe.streams ?? []).find((s) => s.codec_type === "audio");
    if (!aStream) {
      throw new Error(`Track ${i + 1} does not contain a usable audio stream.`);
    }
    const dur = Number(probe.format?.duration ?? 0);
    if (dur <= 0) {
      throw new Error(`Could not determine duration for track ${i + 1}.`);
    }
    durations.push(dur);
  }

  const targetDuration =
    input.options.mode === "crossfade"
      ? durations.reduce((sum, d) => sum + d, 0) -
        input.options.crossfadeSeconds * (input.audioPaths.length - 1)
      : durations[0];

  const meta = AUDIO_FORMAT_META[input.options.outputFormat];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${meta.extension}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${meta.extension}`);

  const args = buildAddTransitionArgs({
    audioPaths: input.audioPaths,
    durationsSeconds: durations,
    outputPath: tempOutputPath,
    options: input.options,
  });

  try {
    input.onProgress?.(30, "Applying audio transition...");
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      targetDurationSeconds: targetDuration > 0 ? targetDuration : undefined,
      signal: input.signal,
      timeoutMs: 15 * 60 * 1000,
      onProgress: (pct) => {
        const mapped = 30 + Math.round(pct * 0.62);
        input.onProgress?.(Math.min(92, mapped), `Applying transition... ${Math.round(pct)}%`);
      },
    });

    input.onProgress?.(95, "Validating output audio...");
    const verified = await validateAudioOutput(tempOutputPath, {
      ffmpegPath: input.ffmpegPath,
      ffprobePath: input.ffprobePath,
      signal: input.signal,
    });

    await fs.rename(tempOutputPath, finalOutputPath);
    input.onProgress?.(100, "Transition applied.");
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
