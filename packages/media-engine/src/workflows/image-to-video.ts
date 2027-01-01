import fs from "node:fs/promises";
import path from "node:path";
import {
  assertSafeLocalImagePath,
  getImageToVideoDimensions,
  type ImageToVideoOptions,
} from "@convertonlinething/shared";
import { runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { inspectImage } from "../imagemagick/image";

export interface ImageToVideoResult {
  outputPath: string;
  mimeType: string;
  extension: string;
  format: string;
  width: number;
  height: number;
  durationSeconds: number;
  warnings: string[];
}

/**
 * Pure FFmpeg argument builder turning a single still image into an H.264 yuv420p MP4
 * with optional real zoompan motion presets (no unintended silent audio track).
 */
export function buildImageToVideoArgs(input: {
  imagePath: string;
  outputPath: string;
  options: ImageToVideoOptions;
}): string[] {
  const { options } = input;
  const { width, height } = getImageToVideoDimensions(options.aspectRatio, options.resolution);
  const fps = options.fps;
  const totalFrames = Math.max(1, Math.round(options.durationSeconds * fps));
  const bg = options.backgroundColor.replace("#", "0x");

  // Stage 1: fit-with-pad or fill-with-crop into the target canvas without distortion.
  const baseCanvas =
    options.fitMode === "fill"
      ? `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`
      : `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=${bg}`;

  // Stage 2: optional real motion filter via FFmpeg zoompan (bounded expressions).
  let vf = `${baseCanvas},format=yuv420p`;
  if (options.motion !== "static") {
    const step = `on/${Math.max(1, totalFrames - 1)}`;
    let z = "1.0";
    let x = "iw/2-(iw/zoom/2)";
    let y = "ih/2-(ih/zoom/2)";

    if (options.motion === "zoom-in") {
      z = `1+0.15*(${step})`;
    } else if (options.motion === "zoom-out") {
      z = `1.15-0.15*(${step})`;
    } else if (options.motion === "pan-left") {
      z = "1.12";
      x = `(iw-iw/zoom)*(1-${step})`;
    } else if (options.motion === "pan-right") {
      z = "1.12";
      x = `(iw-iw/zoom)*(${step})`;
    } else if (options.motion === "pan-up") {
      z = "1.12";
      y = `(ih-ih/zoom)*(1-${step})`;
    } else if (options.motion === "pan-down") {
      z = "1.12";
      y = `(ih-ih/zoom)*(${step})`;
    }

    vf = `${baseCanvas},zoompan=z='${z}':x='${x}':y='${y}':d=${totalFrames}:s=${width}x${height}:fps=${fps},format=yuv420p`;
  }

  return [
    "-y",
    ...(options.motion === "static" ? ["-loop", "1"] : []),
    "-i",
    input.imagePath,
    "-an",
    "-vf",
    vf,
    "-r",
    String(fps),
    "-t",
    options.durationSeconds.toFixed(3),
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
  ];
}

export async function imageToVideo(input: {
  imagePath: string;
  outputDir: string;
  outputBaseName: string;
  options: ImageToVideoOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<ImageToVideoResult> {
  assertSafeLocalImagePath(input.imagePath);
  const warnings: string[] = [];

  input.onProgress?.(10, "Inspecting source image...");
  const info = await inspectImage(input.imagePath, { magickPath: input.magickPath });
  if (info.hasAlpha) {
    warnings.push(
      `Source image contains transparency; transparent areas are composited over ${input.options.backgroundColor}.`,
    );
  }

  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp.mp4`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}.mp4`);
  const args = buildImageToVideoArgs({
    imagePath: input.imagePath,
    outputPath: tempOutputPath,
    options: input.options,
  });

  try {
    input.onProgress?.(40, "Rendering MP4 video with FFmpeg...");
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
    input.onProgress?.(100, "Video ready.");
    return {
      outputPath: finalOutputPath,
      mimeType: "video/mp4",
      extension: ".mp4",
      format: "mp4",
      width: vStream.width ?? width,
      height: vStream.height ?? height,
      durationSeconds: Number(probe.format?.duration ?? input.options.durationSeconds),
      warnings,
    };
  } catch (err) {
    await fs.rm(tempOutputPath, { force: true });
    throw err;
  }
}
