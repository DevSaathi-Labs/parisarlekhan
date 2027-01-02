import path from "node:path";
import {
  assertSafeLocalImagePath,
  formatSupportsAlpha,
  IMAGE_FORMAT_META,
  validateCropBounds,
  type BlurOutputFormat,
  type CoreImageFormat,
  type CropImageOptions,
  type ImageInspectionResult,
} from "@convertonlinething/shared";
import {
  detectImageFormatCapabilities,
  isImageFormatDirectionSupported,
} from "../imagemagick/capabilities";
import { inspectImage, runMagickAtomic } from "../imagemagick/image";
import { buildImageMetadataPolicyArgs } from "../imagemagick/metadata-policy";
import { chooseDefaultBlurFormat } from "./blur-image";

/**
 * Returns displayed dimensions after EXIF orientation normalization so
 * crop bounds match what the browser renders.
 */
export function getOrientedDimensions(info: ImageInspectionResult): {
  width: number;
  height: number;
} {
  const o = (info.orientation ?? "").toLowerCase();
  const swaps =
    o.includes("lefttop") ||
    o.includes("righttop") ||
    o.includes("rightbottom") ||
    o.includes("leftbottom");
  return swaps
    ? { width: info.height, height: info.width }
    : { width: info.width, height: info.height };
}

export function buildCropArgs(input: {
  sourcePath: string;
  sourceInfo: ImageInspectionResult;
  targetFormat: CoreImageFormat;
  options: CropImageOptions;
}): string[] {
  const { x, y, width, height } = input.options;
  const policyArgs = buildImageMetadataPolicyArgs(
    {
      orientation: "auto-orient",
      colorProfile: "preserve",
      metadata: input.options.stripMetadata ? "strip" : "preserve",
      alpha: formatSupportsAlpha(input.targetFormat) ? "preserve" : "flatten",
      matteColor: input.options.matteColor,
    },
    input.targetFormat,
    input.sourceInfo.hasAlpha,
  );

  // Auto-orient happens before -crop so coordinates match the visible image; +repage removes virtual canvas offsets.
  const args: string[] = [
    `${input.sourcePath}[0]`,
    ...policyArgs,
    "-crop",
    `${width}x${height}+${x}+${y}`,
    "+repage",
  ];

  if (input.targetFormat === "JPEG" || input.targetFormat === "WEBP") {
    args.push("-quality", "95");
  }

  return args;
}

export interface CropImageResult {
  outputPath: string;
  format: BlurOutputFormat;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  hasAlpha: boolean;
  warnings: string[];
}

export async function cutImage(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: CropImageOptions;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<CropImageResult> {
  assertSafeLocalImagePath(input.inputPath);
  const warnings: string[] = [];

  input.onProgress?.(10, "Inspecting image...");
  const sourceInfo = await inspectImage(input.inputPath, {
    magickPath: input.magickPath,
  });

  const oriented = getOrientedDimensions(sourceInfo);
  const boundsCheck = validateCropBounds(input.options, oriented.width, oriented.height);
  if (!boundsCheck.valid) {
    throw new Error(boundsCheck.error ?? "Crop rectangle is out of bounds.");
  }

  if (sourceInfo.frameCount > 1) {
    warnings.push(
      `This file contains ${sourceInfo.frameCount} frames/pages. Only the first frame was cropped.`,
    );
  }

  const chosenFormat: BlurOutputFormat =
    input.options.outputFormat ?? chooseDefaultBlurFormat(sourceInfo);
  const coreFormat = chosenFormat.toUpperCase() as CoreImageFormat;

  const caps = await detectImageFormatCapabilities(input.magickPath);
  if (!isImageFormatDirectionSupported(caps, coreFormat, "write")) {
    throw new Error(
      `Output format ${coreFormat} is not supported by the installed ImageMagick build.`,
    );
  }

  if (sourceInfo.hasAlpha && !formatSupportsAlpha(coreFormat)) {
    warnings.push(
      `${coreFormat} does not support transparency; alpha was flattened onto ${input.options.matteColor}.`,
    );
  }

  const meta = IMAGE_FORMAT_META[coreFormat];
  const ext = meta.extensions[0];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${ext}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${ext}`);

  const args = buildCropArgs({
    sourcePath: input.inputPath,
    sourceInfo,
    targetFormat: coreFormat,
    options: input.options,
  });

  input.onProgress?.(40, "Cropping image...");
  const verified = await runMagickAtomic(args, tempOutputPath, finalOutputPath, {
    expectedFormat: coreFormat,
    magickPath: input.magickPath,
    timeoutMs: 60_000,
    signal: input.signal,
  });

  if (verified.width !== input.options.width || verified.height !== input.options.height) {
    throw new Error(
      `Output crop dimensions (${verified.width}×${verified.height}) did not match requested (${input.options.width}×${input.options.height}).`,
    );
  }

  input.onProgress?.(100, "Crop complete.");
  return {
    outputPath: finalOutputPath,
    format: chosenFormat,
    mimeType: meta.mimeType,
    extension: ext,
    width: verified.width,
    height: verified.height,
    hasAlpha: verified.hasAlpha,
    warnings,
  };
}
