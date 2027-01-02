import fs from "node:fs/promises";
import path from "node:path";
import {
  getImageToVideoDimensions,
  type AudioToVideoOptions,
} from "@convertonlinething/shared";
import { runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";

/**
 * Builds FFmpeg arguments for genuine audio-reactive visualizations (waveform,
 * frequency bars, or scrolling spectrum) rendered onto an H.264/AAC MP4.
 */
export function buildAudioToVideoArgs(input: {
  audioPath: string;
  outputPath: string;
  options: AudioToVideoOptions;
}): string[] {
  const { options } = input;
  const { width, height } = getImageToVideoDimensions(options.aspectRatio, options.resolution);
  const bg = options.backgroundColor.replace("#", "0x");
  const fg = options.accentColor.replace("#", "0x");
  const fps = options.fps;

  let visFilter: string;
  if (options.style === "bars") {
    visFilter = `[0:a:0]showfreqs=s=${width}x${Math.round(height * 0.5)}:mode=bar:ascale=log:fscale=log:colors=${fg}[vis];color=c=${bg}:s=${width}x${height}:r=${fps}[bg];[bg][vis]overlay=(W-w)/2:(H-h)/2:shortest=1,format=yuv420p[v]`;
  } else if (options.style === "spectrum") {
    visFilter = `[0:a:0]showspectrum=s=${width}x${height}:mode=combined:color=intensity:slide=scroll:fps=${fps},format=yuv420p[v]`;
  } else {
    visFilter = `[0:a:0]showwaves=s=${width}x${Math.round(height * 0.45)}:mode=line:colors=${fg}:rate=${fps}[vis];color=c=${bg}:s=${width}x${height}:r=${fps}[bg];[bg][vis]overlay=(W-w)/2:(H-h)/2:shortest=1,format=yuv420p[v]`;
  }

  return [
    "-y",
    "-i",
    input.audioPath,
    "-filter_complex",
    visFilter,
    "-map",
    "[v]",
    "-map",
    "0:a:0",
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    "22",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-shortest",
    "-movflags",
    "+faststart",
    input.outputPath,
  ];
}

export interface AudioToVideoResult {
  outputPath: string;
  mimeType: string;
  extension: string;
  format: string;
  width: number;
  height: number;
  durationSeconds: number;
  warnings: string[];
}

export async function audioToVideo(input: {
  audioPath: string;
  outputDir: string;
  outputBaseName: string;
  options: AudioToVideoOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<AudioToVideoResult> {
  const warnings: string[] = [];
  input.onProgress?.(10, "Inspecting source audio...");

  const probe = await probeMedia(input.audioPath, { ffprobePath: input.ffprobePath });
  const aStream = (probe.streams ?? []).find((s) => s.codec_type === "audio");
  if (!aStream) {
    throw new Error("This file does not contain a usable audio stream.");
  }
  const duration = Number(probe.format?.duration ?? 0);

  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp.mp4`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}.mp4`);
  const args = buildAudioToVideoArgs({
    audioPath: input.audioPath,
    outputPath: tempOutputPath,
    options: input.options,
  });

  try {
    input.onProgress?.(25, `Rendering ${input.options.style} visualization video...`);
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      targetDurationSeconds: duration > 0 ? duration : undefined,
      signal: input.signal,
      timeoutMs: 15 * 60 * 1000,
      onProgress: (pct) => {
        const mapped = 25 + Math.round(pct * 0.67);
        input.onProgress?.(Math.min(92, mapped), `Rendering video... ${Math.round(pct)}%`);
      },
    });

    const stat = await fs.stat(tempOutputPath);
    if (stat.size <= 0) {
      throw new Error("FFmpeg produced an empty MP4 output.");
    }

    input.onProgress?.(95, "Validating output video...");
    const verified = await probeMedia(tempOutputPath, { ffprobePath: input.ffprobePath });
    const vStream = (verified.streams ?? []).find((s) => s.codec_type === "video");
    const outAudio = (verified.streams ?? []).find((s) => s.codec_type === "audio");
    if (!vStream || !outAudio) {
      throw new Error("Generated MP4 is missing a valid video or audio stream.");
    }

    await fs.rename(tempOutputPath, finalOutputPath);
    const { width, height } = getImageToVideoDimensions(
      input.options.aspectRatio,
      input.options.resolution,
    );
    input.onProgress?.(100, "Visualizer video ready.");
    return {
      outputPath: finalOutputPath,
      mimeType: "video/mp4",
      extension: ".mp4",
      format: "mp4",
      width: vStream.width ?? width,
      height: vStream.height ?? height,
      durationSeconds: Number(verified.format?.duration ?? duration),
      warnings,
    };
  } catch (err) {
    await fs.rm(tempOutputPath, { force: true });
    throw err;
  }
}
