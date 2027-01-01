import fs from "node:fs/promises";
import path from "node:path";
import { AUDIO_FORMAT_META, type IncreaseVolumeOptions } from "@convertonlinething/shared";
import { runBinary, runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { validateAudioOutput } from "../audio/validation";

export function buildIncreaseVolumeFilter(
  options: IncreaseVolumeOptions,
  measuredPeakGainDb?: number,
): string {
  if (options.mode === "loudness") {
    const lufs = Math.min(-9, Math.max(-24, options.targetLufs));
    return `loudnorm=I=${lufs.toFixed(1)}:TP=-1.5:LRA=11`;
  }

  if (options.mode === "peak") {
    const deltaDb = measuredPeakGainDb !== undefined ? Math.min(24, Math.max(-12, measuredPeakGainDb)) : 0;
    const base = `volume=${deltaDb.toFixed(2)}dB`;
    return options.preventClipping ? `${base},alimiter=limit=0.891:level=disabled` : base;
  }

  const db = Math.min(24, Math.max(-12, options.gainDb));
  const base = `volume=${db.toFixed(2)}dB`;
  return options.preventClipping ? `${base},alimiter=limit=0.891:level=disabled` : base;
}

export function buildIncreaseVolumeArgs(input: {
  inputPath: string;
  outputPath: string;
  options: IncreaseVolumeOptions;
  measuredPeakGainDb?: number;
}): string[] {
  const { options } = input;
  const meta = AUDIO_FORMAT_META[options.outputFormat];
  const filter = buildIncreaseVolumeFilter(options, input.measuredPeakGainDb);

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
  if (meta.supportsBitrate) args.push("-b:a", "192k");
  if (options.outputFormat === "mp3") args.push("-id3v2_version", "3", "-write_id3v1", "1");
  else if (options.outputFormat === "m4a") args.push("-f", "ipod", "-movflags", "+faststart");
  args.push(input.outputPath);
  return args;
}

async function detectMaxVolumeDb(
  inputPath: string,
  ffmpegPath: string,
  signal?: AbortSignal,
): Promise<number | undefined> {
  const res = await runBinary(
    ffmpegPath,
    ["-hide_banner", "-i", inputPath, "-map", "0:a:0", "-af", "volumedetect", "-f", "null", "-"],
    { signal, timeoutMs: 60_000 },
  );
  const match = res.stderr.match(/max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/i);
  if (!match) return undefined;
  const val = Number(match[1]);
  return Number.isFinite(val) ? val : undefined;
}

export interface IncreaseVolumeResult {
  outputPath: string;
  format: IncreaseVolumeOptions["outputFormat"];
  mimeType: string;
  extension: string;
  codec: string;
  durationSeconds: number;
  sampleRate?: number;
  channels?: number;
  appliedGainDb?: number;
  warnings: string[];
}

export async function increaseVolume(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: IncreaseVolumeOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<IncreaseVolumeResult> {
  const ffmpegPath = input.ffmpegPath ?? process.env.FFMPEG_PATH ?? "ffmpeg";
  const warnings: string[] = [];

  input.onProgress?.(10, "Inspecting source audio...");
  const probe = await probeMedia(input.inputPath, { ffprobePath: input.ffprobePath });
  const aStream = (probe.streams ?? []).find((s) => s.codec_type === "audio");
  if (!aStream) {
    throw new Error("This file does not contain a usable audio stream.");
  }
  const duration = Number(probe.format?.duration ?? 0);

  let measuredPeakGainDb: number | undefined;
  if (input.options.mode === "peak") {
    input.onProgress?.(20, "Measuring peak level...");
    const maxVol = await detectMaxVolumeDb(input.inputPath, ffmpegPath, input.signal);
    if (maxVol !== undefined) {
      // Target -1.0 dBFS true peak ceiling.
      measuredPeakGainDb = Number((-1.0 - maxVol).toFixed(2));
    } else {
      warnings.push("Could not measure source peak level; applied 0 dB with safety limiter.");
    }
  }

  const meta = AUDIO_FORMAT_META[input.options.outputFormat];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${meta.extension}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${meta.extension}`);

  const args = buildIncreaseVolumeArgs({
    inputPath: input.inputPath,
    outputPath: tempOutputPath,
    options: input.options,
    measuredPeakGainDb,
  });

  try {
    input.onProgress?.(35, "Applying volume adjustment...");
    await runFfmpeg(args, {
      ffmpegPath,
      targetDurationSeconds: duration > 0 ? duration : undefined,
      signal: input.signal,
      timeoutMs: 10 * 60 * 1000,
      onProgress: (pct) => {
        const mapped = 35 + Math.round(pct * 0.57);
        input.onProgress?.(Math.min(92, mapped), `Adjusting volume... ${Math.round(pct)}%`);
      },
    });

    input.onProgress?.(95, "Validating output audio...");
    const verified = await validateAudioOutput(tempOutputPath, {
      ffmpegPath,
      ffprobePath: input.ffprobePath,
      signal: input.signal,
    });

    await fs.rename(tempOutputPath, finalOutputPath);
    input.onProgress?.(100, "Volume adjustment complete.");
    return {
      outputPath: finalOutputPath,
      format: input.options.outputFormat,
      mimeType: meta.mimeType,
      extension: meta.extension,
      codec: verified.codec,
      durationSeconds: verified.durationSeconds,
      sampleRate: verified.sampleRate,
      channels: verified.channels,
      appliedGainDb:
        input.options.mode === "peak" ? measuredPeakGainDb : input.options.mode === "gain" ? input.options.gainDb : undefined,
      warnings,
    };
  } catch (err) {
    await fs.rm(tempOutputPath, { force: true });
    throw err;
  }
}
