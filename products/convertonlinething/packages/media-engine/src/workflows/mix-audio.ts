import fs from "node:fs/promises";
import path from "node:path";
import {
  AUDIO_FORMAT_META,
  MIX_AUDIO_MAX_COUNT,
  MIX_AUDIO_MIN_COUNT,
  type MixAudioOptions,
} from "@convertonlinething/shared";
import { runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { validateAudioOutput } from "../audio/validation";

/**
 * Builds a simultaneous multi-track FFmpeg `amix` filtergraph with per-track
 * volume, mute/solo, stereo pan, and millisecond start delay.
 */
export function buildMixAudioArgs(input: {
  audioPaths: string[];
  outputPath: string;
  options: MixAudioOptions;
}): string[] {
  const { audioPaths, options } = input;
  const meta = AUDIO_FORMAT_META[options.outputFormat];
  const anySolo = options.tracks.some((t) => t.solo);

  const activeIndices = audioPaths
    .map((_, i) => i)
    .filter((i) => {
      const t = options.tracks[i];
      if (!t) return false;
      if (anySolo) return t.solo;
      return !t.muted;
    });

  if (activeIndices.length === 0) {
    throw new Error("At least one unmuted/solo track is required to create a mix.");
  }

  const args: string[] = ["-y"];
  for (const p of audioPaths) args.push("-i", p);

  const filterParts: string[] = [];
  const mixInputs: string[] = [];

  for (const idx of activeIndices) {
    const t = options.tracks[idx];
    const vol = (t.volumePercent / 100).toFixed(3);
    const leftGain = (1 - Math.max(0, t.pan)).toFixed(3);
    const rightGain = (1 + Math.min(0, t.pan)).toFixed(3);
    const delayMs = Math.round(t.delaySeconds * 1000);

    const chain = [
      "aresample=44100",
      "aformat=sample_fmts=fltp:channel_layouts=stereo",
      `pan=stereo|c0=${leftGain}*c0|c1=${rightGain}*c1`,
      `volume=${vol}`,
    ];
    if (delayMs > 0) {
      chain.push(`adelay=${delayMs}|${delayMs}`);
    }

    filterParts.push(`[${idx}:a:0]${chain.join(",")}[m${idx}]`);
    mixInputs.push(`[m${idx}]`);
  }

  const tailFilters: string[] = [];
  if (mixInputs.length > 1) {
    tailFilters.push(`amix=inputs=${mixInputs.length}:duration=${options.durationMode}:dropout_transition=0:normalize=0`);
  }
  if (options.preventClipping) {
    tailFilters.push("alimiter=limit=0.891:level=disabled");
  }
  if (options.normalize) {
    tailFilters.push("loudnorm=I=-14:TP=-1.5:LRA=11");
  }

  const tail = tailFilters.length > 0 ? tailFilters.join(",") : "anull";
  filterParts.push(`${mixInputs.join("")}${tail}[out]`);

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

export interface MixAudioResult {
  outputPath: string;
  format: MixAudioOptions["outputFormat"];
  mimeType: string;
  extension: string;
  codec: string;
  durationSeconds: number;
  sampleRate?: number;
  channels?: number;
  warnings: string[];
}

export async function mixAudio(input: {
  audioPaths: string[];
  outputDir: string;
  outputBaseName: string;
  options: MixAudioOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<MixAudioResult> {
  if (
    input.audioPaths.length < MIX_AUDIO_MIN_COUNT ||
    input.audioPaths.length > MIX_AUDIO_MAX_COUNT
  ) {
    throw new Error(
      `Provide between ${MIX_AUDIO_MIN_COUNT} and ${MIX_AUDIO_MAX_COUNT} audio tracks to mix.`,
    );
  }

  const warnings: string[] = [];
  input.onProgress?.(10, "Inspecting uploaded tracks...");

  let maxDuration = 0;
  for (let i = 0; i < input.audioPaths.length; i++) {
    const probe = await probeMedia(input.audioPaths[i], { ffprobePath: input.ffprobePath });
    const aStream = (probe.streams ?? []).find((s) => s.codec_type === "audio");
    if (!aStream) {
      throw new Error(`Track ${i + 1} does not contain a usable audio stream.`);
    }
    const dur = Number(probe.format?.duration ?? 0) + (input.options.tracks[i]?.delaySeconds ?? 0);
    if (dur > maxDuration) maxDuration = dur;
  }

  const meta = AUDIO_FORMAT_META[input.options.outputFormat];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${meta.extension}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${meta.extension}`);

  const args = buildMixAudioArgs({
    audioPaths: input.audioPaths,
    outputPath: tempOutputPath,
    options: input.options,
  });

  try {
    input.onProgress?.(30, `Mixing ${input.audioPaths.length} tracks...`);
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      targetDurationSeconds: maxDuration > 0 ? maxDuration : undefined,
      signal: input.signal,
      timeoutMs: 15 * 60 * 1000,
      onProgress: (pct) => {
        const mapped = 30 + Math.round(pct * 0.62);
        input.onProgress?.(Math.min(92, mapped), `Mixing audio... ${Math.round(pct)}%`);
      },
    });

    input.onProgress?.(95, "Validating mixed audio...");
    const verified = await validateAudioOutput(tempOutputPath, {
      ffmpegPath: input.ffmpegPath,
      ffprobePath: input.ffprobePath,
      signal: input.signal,
    });

    await fs.rename(tempOutputPath, finalOutputPath);
    input.onProgress?.(100, "Audio mix complete.");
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
