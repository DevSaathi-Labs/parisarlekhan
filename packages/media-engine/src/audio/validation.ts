import fs from "node:fs/promises";
import { runBinary } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";

export interface ValidatedAudioOutput {
  codec: string;
  sampleRate?: number;
  channels?: number;
  durationSeconds: number;
  sizeBytes: number;
  formatName: string;
}

/**
 * Validates a generated audio output file using FFprobe plus a null-decode pass
 * (`ffmpeg -v error -i <path> -f null -`) before exposing it for download.
 */
export async function validateAudioOutput(
  filePath: string,
  options: {
    ffmpegPath?: string;
    ffprobePath?: string;
    runNullDecode?: boolean;
    timeoutMs?: number;
    signal?: AbortSignal;
  } = {},
): Promise<ValidatedAudioOutput> {
  const stat = await fs.stat(filePath);
  if (stat.size <= 0) {
    throw new Error("Audio processing produced an empty output file.");
  }

  const probe = await probeMedia(filePath, {
    ffprobePath: options.ffprobePath,
    timeoutMs: 20_000,
  });
  const audioStream = (probe.streams ?? []).find((s) => s.codec_type === "audio");
  if (!audioStream || !audioStream.codec_name) {
    throw new Error("Generated audio file is missing a valid audio stream.");
  }

  if (options.runNullDecode !== false) {
    const ffmpegPath = options.ffmpegPath ?? process.env.FFMPEG_PATH ?? "ffmpeg";
    await runBinary(
      ffmpegPath,
      ["-hide_banner", "-v", "error", "-i", filePath, "-map", "0:a:0", "-f", "null", "-"],
      { timeoutMs: options.timeoutMs ?? 60_000, signal: options.signal },
    );
  }

  return {
    codec: audioStream.codec_name,
    sampleRate: audioStream.sample_rate ? Number(audioStream.sample_rate) : undefined,
    channels: audioStream.channels,
    durationSeconds: Number(probe.format?.duration ?? 0),
    sizeBytes: stat.size,
    formatName: probe.format?.format_name ?? "unknown",
  };
}
