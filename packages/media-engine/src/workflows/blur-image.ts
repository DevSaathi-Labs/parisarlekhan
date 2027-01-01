import path from "node:path";
import {
  assertSafeLocalImagePath,
  BLUR_STRENGTH_MAX,
  BLUR_STRENGTH_MIN,
  formatSupportsAlpha,
  IMAGE_FORMAT_META,
  type BlurImageOptions,
  type BlurOutputFormat,
  type CoreImageFormat,
  type ImageInspectionResult,
} from "@convertonlinething/shared";
import {
  detectImageFormatCapabilities,
  isImageFormatDirectionSupported,
} from "../imagemagick/capabilities";
import { inspectImage, runMagickAtomic } from "../imagemagick/image";
import { buildImageMetadataPolicyArgs } from "../imagemagick/metadata-policy";

export function chooseDefaultBlurFormat(source: ImageInspectionResult): BlurOutputFormat {
  const srcFmt = source.format.toUpperCase();
  if (source.hasAlpha) {
    return srcFmt === "WEBP" ? "webp" : "png";
  }
  if (srcFmt === "JPEG" || srcFmt === "JPG") return "jpeg";
  if (srcFmt === "WEBP") return "webp";
  if (srcFmt === "TIFF" || srcFmt === "TIF") return "tiff";
  if (srcFmt === "BMP") return "bmp";
  if (srcFmt === "GIF") return "gif";
  return "png";
}

export function buildBlurArgs(input: {
  sourcePath: string;
  sourceInfo: ImageInspectionResult;
  targetFormat: CoreImageFormat;
  options: BlurImageOptions;
}): string[] {
  const sigma = Math.min(BLUR_STRENGTH_MAX, Math.max(BLUR_STRENGTH_MIN, input.options.strength));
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

  const keepAlpha = input.sourceInfo.hasAlpha && formatSupportsAlpha(input.targetFormat);

  // Use [0] for single-frame blur so animated/multi-page files don't explode memory.
  // When preserving alpha, blur across all RGBA channels to avoid dark RGB fringe halos.
  const args: string[] = [
    `${input.sourcePath}[0]`,
    ...policyArgs,
    ...(keepAlpha ? ["-channel", "RGBA"] : []),
    "-gaussian-blur",
    `0x${sigma.toFixed(2)}`,
    ...(keepAlpha ? ["+channel"] : []),
  ];

  if (input.targetFormat === "JPEG" || input.targetFormat === "WEBP") {
    args.push("-quality", "92");
  }

  return args;
}

export interface BlurImageResult {
  outputPath: string;
  format: BlurOutputFormat;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  hasAlpha: boolean;
  warnings: string[];
}

export async function blurImage(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: BlurImageOptions;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<BlurImageResult> {
  assertSafeLocalImagePath(input.inputPath);
  const warnings: string[] = [];

  input.onProgress?.(10, "Inspecting image...");
  const sourceInfo = await inspectImage(input.inputPath, {
    magickPath: input.magickPath,
  });

  if (sourceInfo.frameCount > 1) {
    warnings.push(
      `This file contains ${sourceInfo.frameCount} frames/pages. Only the first frame was blurred.`,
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

  const args = buildBlurArgs({
    sourcePath: input.inputPath,
    sourceInfo,
    targetFormat: coreFormat,
    options: input.options,
  });

  input.onProgress?.(40, "Applying Gaussian blur...");
  const verified = await runMagickAtomic(args, tempOutputPath, finalOutputPath, {
    expectedFormat: coreFormat,
    magickPath: input.magickPath,
    timeoutMs: 60_000,
    signal: input.signal,
  });

  input.onProgress?.(100, "Blur complete.");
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
