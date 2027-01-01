import fs from "node:fs/promises";
import path from "node:path";
import type { RemoveAudioFromVideoOptions } from "@convertonlinething/shared";
import { runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";

const VIDEO_CONTAINER_META: Record<
  RemoveAudioFromVideoOptions["outputFormat"],
  { extension: string; mimeType: string }
> = {
  mp4: { extension: ".mp4", mimeType: "video/mp4" },
  mkv: { extension: ".mkv", mimeType: "video/x-matroska" },
  mov: { extension: ".mov", mimeType: "video/quicktime" },
  webm: { extension: ".webm", mimeType: "video/webm" },
};

/**
 * Builds an FFmpeg command that strips all audio streams (`-an`) while copying
 * the video stream losslessly (`-c:v copy`).
 */
export function buildRemoveAudioFromVideoArgs(
  inputPath: string,
  outputPath: string,
  options: RemoveAudioFromVideoOptions,
): string[] {
  const args = ["-y", "-i", inputPath, "-map", "0:v:0", "-c:v", "copy", "-an", "-sn", "-dn"];
  if (options.outputFormat === "mp4" || options.outputFormat === "mov") {
    args.push("-movflags", "+faststart");
  }
  args.push(outputPath);
  return args;
}

export interface RemoveAudioFromVideoResult {
  outputPath: string;
  format: RemoveAudioFromVideoOptions["outputFormat"];
  mimeType: string;
  extension: string;
  durationSeconds: number;
  width?: number;
  height?: number;
  warnings: string[];
}

export async function removeAudioFromVideo(input: {
  videoPath: string;
  outputDir: string;
  outputBaseName: string;
  options: RemoveAudioFromVideoOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<RemoveAudioFromVideoResult> {
  const warnings: string[] = [];
  input.onProgress?.(10, "Inspecting video stream...");

  const probe = await probeMedia(input.videoPath, { ffprobePath: input.ffprobePath });
  const streams = probe.streams ?? [];
  const vStream = streams.find((s) => s.codec_type === "video");
  if (!vStream) {
    throw new Error("This file does not contain a usable video stream.");
  }

  const audioStreams = streams.filter((s) => s.codec_type === "audio");
  if (audioStreams.length === 0) {
    warnings.push("This video already had no audio track. The video stream was copied cleanly.");
  }

  const durationSeconds = Number(probe.format?.duration ?? 0);
  const meta = VIDEO_CONTAINER_META[input.options.outputFormat];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${meta.extension}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${meta.extension}`);

  const args = buildRemoveAudioFromVideoArgs(input.videoPath, tempOutputPath, input.options);

  try {
    input.onProgress?.(35, "Removing audio tracks...");
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      targetDurationSeconds: durationSeconds > 0 ? durationSeconds : undefined,
      signal: input.signal,
      timeoutMs: 10 * 60 * 1000,
      onProgress: (pct) => {
        const mapped = 35 + Math.round(pct * 0.55);
        input.onProgress?.(Math.min(90, mapped), `Stripping audio... ${Math.round(pct)}%`);
      },
    });

    input.onProgress?.(94, "Verifying silent video output...");
    const verify = await probeMedia(tempOutputPath, { ffprobePath: input.ffprobePath });
    const outStreams = verify.streams ?? [];
    const outVideo = outStreams.find((s) => s.codec_type === "video");
    const outAudioCount = outStreams.filter((s) => s.codec_type === "audio").length;
    if (!outVideo) {
      throw new Error("Output video is missing its video stream.");
    }
    if (outAudioCount > 0) {
      throw new Error("Audio stream could not be removed from the output file.");
    }

    await fs.rename(tempOutputPath, finalOutputPath);
    input.onProgress?.(100, "Audio removed.");

    return {
      outputPath: finalOutputPath,
      format: input.options.outputFormat,
      mimeType: meta.mimeType,
      extension: meta.extension,
      durationSeconds: Number(verify.format?.duration ?? durationSeconds),
      width: outVideo.width,
      height: outVideo.height,
      warnings,
    };
  } catch (err) {
    await fs.rm(tempOutputPath, { force: true });
    throw err;
  }
}
