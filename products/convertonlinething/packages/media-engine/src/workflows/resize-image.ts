import path from "node:path";
import {
  assertSafeLocalImagePath,
  formatSupportsAlpha,
  IMAGE_FORMAT_META,
  IMAGE_RESOURCE_LIMITS,
  type BlurOutputFormat,
  type CoreImageFormat,
  type ImageInspectionResult,
  type ResizeImageOptions,
} from "@convertonlinething/shared";
import {
  detectImageFormatCapabilities,
  isImageFormatDirectionSupported,
} from "../imagemagick/capabilities";
import { inspectImage, runMagickAtomic } from "../imagemagick/image";
import { buildImageMetadataPolicyArgs } from "../imagemagick/metadata-policy";
import { chooseDefaultBlurFormat } from "./blur-image";

export function buildResizeArgs(input: {
  sourcePath: string;
  sourceInfo: ImageInspectionResult;
  targetFormat: CoreImageFormat;
  options: ResizeImageOptions;
}): string[] {
  const { width, height, fitMode } = input.options;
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

  // Auto-orient before sizing so output matches displayed orientation.
  // Use Lanczos high-quality resampling for sharp photographic and graphic scaling.
  const args: string[] = [`${input.sourcePath}[0]`, ...policyArgs, "-filter", "Lanczos"];

  if (fitMode === "cover") {
    if (formatSupportsAlpha(input.targetFormat)) {
      args.push("-background", "none");
    }
    args.push(
      "-resize",
      `${width}x${height}^`,
      "-gravity",
      "center",
      "-extent",
      `${width}x${height}`,
      "+repage",
    );
  } else if (fitMode === "stretch") {
    args.push("-resize", `${width}x${height}!`);
  } else {
    args.push("-resize", `${width}x${height}`);
  }

  if (input.targetFormat === "JPEG" || input.targetFormat === "WEBP") {
    args.push("-quality", "95");
  }

  return args;
}

export interface ResizeImageResult {
  outputPath: string;
  format: BlurOutputFormat;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  hasAlpha: boolean;
  warnings: string[];
}

export async function resizeImage(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: ResizeImageOptions;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<ResizeImageResult> {
  assertSafeLocalImagePath(input.inputPath);
  const warnings: string[] = [];

  if (input.options.width * input.options.height > IMAGE_RESOURCE_LIMITS.maxPixels) {
    throw new Error(
      `Requested output dimensions (${input.options.width}×${input.options.height}) exceed the maximum allowed pixel limit.`,
    );
  }

  input.onProgress?.(10, "Inspecting image...");
  const sourceInfo = await inspectImage(input.inputPath, {
    magickPath: input.magickPath,
  });

  if (sourceInfo.frameCount > 1) {
    warnings.push(
      `This file contains ${sourceInfo.frameCount} frames/pages. Only the first frame was resized.`,
    );
  }

  if (input.options.fitMode === "stretch") {
    warnings.push("Stretch mode was applied; aspect ratio distortion may occur.");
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

  const args = buildResizeArgs({
    sourcePath: input.inputPath,
    sourceInfo,
    targetFormat: coreFormat,
    options: input.options,
  });

  input.onProgress?.(40, "Resizing image...");
  const verified = await runMagickAtomic(args, tempOutputPath, finalOutputPath, {
    expectedFormat: coreFormat,
    magickPath: input.magickPath,
    timeoutMs: 60_000,
    signal: input.signal,
  });

  input.onProgress?.(100, "Resize complete.");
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
