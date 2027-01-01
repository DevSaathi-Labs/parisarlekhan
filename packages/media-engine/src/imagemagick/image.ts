import fsp from "node:fs/promises";
import {
  assertSafeLocalImagePath,
  IMAGE_RESOURCE_LIMITS,
  type ImageInspectionResult,
} from "@convertonlinething/shared";
import { runBinary } from "../ffmpeg/runner";

function limitArgs(maxDimension: number = IMAGE_RESOURCE_LIMITS.maxDimension): string[] {
  return [
    "-limit",
    "memory",
    IMAGE_RESOURCE_LIMITS.memoryLimit,
    "-limit",
    "map",
    IMAGE_RESOURCE_LIMITS.mapLimit,
    "-limit",
    "disk",
    IMAGE_RESOURCE_LIMITS.diskLimit,
    "-limit",
    "area",
    `${Math.floor(IMAGE_RESOURCE_LIMITS.maxPixels / 1_000_000)}MP`,
    "-limit",
    "width",
    String(maxDimension),
    "-limit",
    "height",
    String(maxDimension),
    "-limit",
    "list-length",
    String(IMAGE_RESOURCE_LIMITS.maxFrames + 1),
    "-limit",
    "time",
    String(IMAGE_RESOURCE_LIMITS.timeLimitSeconds),
  ];
}

export async function inspectImage(
  imagePath: string,
  options: { magickPath?: string; timeoutMs?: number } = {},
): Promise<ImageInspectionResult> {
  assertSafeLocalImagePath(imagePath);
  const magickPath = options.magickPath ?? process.env.MAGICK_PATH ?? "magick";

  // Read a bounded sequence so %n reports the total frame/page count.
  const result = await runBinary(
    magickPath,
    [
      "identify",
      ...limitArgs(),
      "-format",
      "%m|%w|%h|%A|%n|%[colorspace]|%z|%[orientation]|%[profile:icc]\\n",
      imagePath,
    ],
    { timeoutMs: options.timeoutMs ?? 20_000 },
  );

  const firstLine = result.stdout.trim().split(/\r?\n/)[0];
  if (!firstLine) {
    throw new Error("Could not inspect the image file. It may be corrupted or unsupported.");
  }

  const [
    format,
    widthStr,
    heightStr,
    alphaStr,
    framesStr,
    colorspace,
    depthStr,
    orientation,
    iccProfile,
  ] = firstLine.split("|");

  const width = Number(widthStr);
  const height = Number(heightStr);
  const pixelCount = width * height;
  const frameCount = Math.max(1, Number(framesStr) || 1);
  const bitDepth = Number(depthStr) || undefined;

  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error("Invalid image dimensions detected.");
  }
  if (width > IMAGE_RESOURCE_LIMITS.maxDimension || height > IMAGE_RESOURCE_LIMITS.maxDimension) {
    throw new Error(
      `Image dimensions exceed the maximum allowed ${IMAGE_RESOURCE_LIMITS.maxDimension}px limit.`,
    );
  }
  if (pixelCount > IMAGE_RESOURCE_LIMITS.maxPixels) {
    throw new Error(
      `Image pixel count (${pixelCount.toLocaleString()}) exceeds the maximum allowed ${IMAGE_RESOURCE_LIMITS.maxPixels.toLocaleString()} pixel limit.`,
    );
  }
  if (frameCount > IMAGE_RESOURCE_LIMITS.maxFrames) {
    throw new Error(
      `Image frame count exceeds the maximum allowed ${IMAGE_RESOURCE_LIMITS.maxFrames} frames.`,
    );
  }

  return {
    format: (format ?? "unknown").toUpperCase(),
    width,
    height,
    pixelCount,
    hasAlpha: alphaStr === "Blend" || alphaStr === "True",
    frameCount,
    colorspace: colorspace || undefined,
    bitDepth,
    orientation: orientation && orientation !== "Undefined" ? orientation : undefined,
    hasIccProfile: Boolean(iccProfile && iccProfile.trim().length > 0),
  };
}

/**
 * Executes an ImageMagick command writing to a temporary path, validates existence,
 * non-zero size, expected format and full decode via `inspectImage`, and only then
 * atomically moves it to `finalOutputPath`. Cleans up temp output on failure.
 */
export async function runMagickAtomic(
  args: string[],
  tempOutputPath: string,
  finalOutputPath: string,
  options: {
    expectedFormat?: string;
    magickPath?: string;
    timeoutMs?: number;
    signal?: AbortSignal;
  } = {},
): Promise<ImageInspectionResult> {
  assertSafeLocalImagePath(tempOutputPath);
  assertSafeLocalImagePath(finalOutputPath);
  const magickPath = options.magickPath ?? process.env.MAGICK_PATH ?? "magick";

  try {
    await runBinary(magickPath, [...limitArgs(), ...args, tempOutputPath], {
      timeoutMs: options.timeoutMs ?? 45_000,
      signal: options.signal,
    });

    const stat = await fsp.stat(tempOutputPath);
    if (stat.size <= 0) {
      throw new Error("Image processing produced an empty output file.");
    }

    const verified = await inspectImage(tempOutputPath, {
      magickPath,
      timeoutMs: 20_000,
    });

    if (options.expectedFormat) {
      const want = options.expectedFormat.toUpperCase().replace("JPG", "JPEG");
      const got = verified.format.toUpperCase().replace("JPG", "JPEG");
      if (got !== want) {
        throw new Error(`Expected output format ${want}, but got ${got}.`);
      }
    }

    await fsp.rename(tempOutputPath, finalOutputPath);
    return verified;
  } catch (err) {
    await fsp.rm(tempOutputPath, { force: true });
    throw err;
  }
}

export async function normalizeImage(
  inputPath: string,
  outputPath: string,
  options: {
    magickPath?: string;
    backgroundColor?: string;
    maxDimension?: number;
    quality?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
  } = {},
): Promise<string> {
  assertSafeLocalImagePath(inputPath);
  assertSafeLocalImagePath(outputPath);
  const magickPath = options.magickPath ?? process.env.MAGICK_PATH ?? "magick";
  const backgroundColor = options.backgroundColor ?? "#000000";
  const maxDimension = options.maxDimension ?? 2000;
  const quality = options.quality ?? 92;

  await runBinary(
    magickPath,
    [
      ...limitArgs(),
      `${inputPath}[0]`,
      "-auto-orient",
      "-strip",
      "-background",
      backgroundColor,
      "-alpha",
      "remove",
      "-alpha",
      "off",
      "-resize",
      `${maxDimension}x${maxDimension}>`,
      "-colorspace",
      "sRGB",
      "-quality",
      String(quality),
      outputPath,
    ],
    {
      timeoutMs: options.timeoutMs ?? 45_000,
      signal: options.signal,
    },
  );

  return outputPath;
}
