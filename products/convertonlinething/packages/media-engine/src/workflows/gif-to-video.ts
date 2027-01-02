import fs from "node:fs/promises";
import path from "node:path";
import {
  assertSafeLocalImagePath,
  getImageToVideoDimensions,
  type GifToVideoOptions,
} from "@convertonlinething/shared";
import { runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { inspectImage } from "../imagemagick/image";

export interface GifToVideoResult {
  outputPath: string;
  mimeType: string;
  extension: string;
  format: string;
  width: number;
  height: number;
  durationSeconds: number;
  frameCount: number;
  warnings: string[];
}

/**
 * Pure FFmpeg argument builder converting an animated GIF into H.264 yuv420p MP4
 * with explicit transparency flattening onto the chosen background color.
 */
export function buildGifToVideoArgs(input: {
  gifPath: string;
  outputPath: string;
  options: GifToVideoOptions;
}): string[] {
  const { options } = input;
  const { width, height } = getImageToVideoDimensions(options.aspectRatio, options.resolution);
  const bg = options.backgroundColor.replace("#", "0x");

  // Composite decoded GIF frames over a solid color canvas to flatten GIF 1-bit transparency.
  const scaleExpr =
    options.fitMode === "fill"
      ? `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`
      : `scale=${width}:${height}:force_original_aspect_ratio=decrease`;

  const fpsSuffix = options.fpsMode === "source" ? "" : `,fps=${options.fpsMode}`;
  const filterComplex = `[0:v]${scaleExpr},format=rgba[fg];color=c=${bg}:s=${width}x${height}[bg];[bg][fg]overlay=(W-w)/2:(H-h)/2:shortest=1${fpsSuffix},format=yuv420p[out]`;

  const args: string[] = ["-y"];
  if (options.loopCount > 1) {
    args.push("-stream_loop", String(options.loopCount - 1));
  }
  args.push(
    "-ignore_loop",
    "1",
    "-i",
    input.gifPath,
    "-an",
    "-filter_complex",
    filterComplex,
    "-map",
    "[out]",
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    "20",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    input.outputPath,
  );
  return args;
}

export async function gifToVideo(input: {
  gifPath: string;
  outputDir: string;
  outputBaseName: string;
  options: GifToVideoOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<GifToVideoResult> {
  assertSafeLocalImagePath(input.gifPath);
  const warnings: string[] = [];

  input.onProgress?.(10, "Inspecting GIF animation...");
  const info = await inspectImage(input.gifPath, { magickPath: input.magickPath });
  if (info.format.toUpperCase() !== "GIF") {
    throw new Error(`Expected a GIF file, but detected ${info.format}.`);
  }

  if (info.frameCount <= 1) {
    warnings.push(
      "This GIF contains only 1 frame (static). It will be encoded as a single-frame video.",
    );
  }
  if (info.hasAlpha) {
    warnings.push(
      `H.264 MP4 does not support transparency; transparent GIF pixels were flattened onto ${input.options.backgroundColor}.`,
    );
  }
  if (input.options.fpsMode !== "source") {
    warnings.push(
      `Variable GIF frame delays were converted to constant ${input.options.fpsMode} fps.`,
    );
  }

  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp.mp4`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}.mp4`);
  const args = buildGifToVideoArgs({
    gifPath: input.gifPath,
    outputPath: tempOutputPath,
    options: input.options,
  });

  try {
    input.onProgress?.(40, "Converting GIF animation to MP4...");
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      signal: input.signal,
      timeoutMs: 120_000,
    });

    const stat = await fs.stat(tempOutputPath);
    if (stat.size === 0) {
      throw new Error("FFmpeg produced an empty MP4 output.");
    }

    input.onProgress?.(90, "Validating output video...");
    const probe = await probeMedia(tempOutputPath, { ffprobePath: input.ffprobePath });
    const vStream = (probe.streams ?? []).find((s) => s.codec_type === "video");
    if (!vStream) {
      throw new Error("Generated MP4 is missing a valid video stream.");
    }

    await fs.rename(tempOutputPath, finalOutputPath);

    const { width, height } = getImageToVideoDimensions(
      input.options.aspectRatio,
      input.options.resolution,
    );
    input.onProgress?.(100, "MP4 conversion complete.");
    return {
      outputPath: finalOutputPath,
      mimeType: "video/mp4",
      extension: ".mp4",
      format: "mp4",
      width: vStream.width ?? width,
      height: vStream.height ?? height,
      durationSeconds: Number(probe.format?.duration ?? 0),
      frameCount: info.frameCount,
      warnings,
    };
  } catch (err) {
    await fs.rm(tempOutputPath, { force: true });
    throw err;
  }
}
