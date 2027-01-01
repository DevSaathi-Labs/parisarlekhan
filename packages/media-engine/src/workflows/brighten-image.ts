import path from "node:path";
import {
  assertSafeLocalImagePath,
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  CONTRAST_MAX,
  CONTRAST_MIN,
  formatSupportsAlpha,
  IMAGE_FORMAT_META,
  type BlurOutputFormat,
  type BrightenImageOptions,
  type CoreImageFormat,
  type ImageInspectionResult,
} from "@convertonlinething/shared";
import {
  detectImageFormatCapabilities,
  isImageFormatDirectionSupported,
} from "../imagemagick/capabilities";
import { inspectImage, runMagickAtomic } from "../imagemagick/image";
import { buildImageMetadataPolicyArgs } from "../imagemagick/metadata-policy";
import { chooseDefaultBlurFormat } from "./blur-image";

export function buildBrightenArgs(input: {
  sourcePath: string;
  sourceInfo: ImageInspectionResult;
  targetFormat: CoreImageFormat;
  options: BrightenImageOptions;
}): string[] {
  const b = Math.min(BRIGHTNESS_MAX, Math.max(BRIGHTNESS_MIN, input.options.brightness));
  const c = Math.min(CONTRAST_MAX, Math.max(CONTRAST_MIN, input.options.contrast));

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

  const args: string[] = [`${input.sourcePath}[0]`, ...policyArgs];

  // Neutral setting (0, 0) omits adjustment so original pixels are preserved as closely as the format allows.
  // Limit adjustment to RGB channels when preserving alpha so transparent pixels are never altered.
  if (b !== 0 || c !== 0) {
    const keepAlpha = input.sourceInfo.hasAlpha && formatSupportsAlpha(input.targetFormat);
    if (keepAlpha) args.push("-channel", "RGB");
    args.push("-brightness-contrast", `${b.toFixed(1)}x${c.toFixed(1)}`);
    if (keepAlpha) args.push("+channel");
  }

  if (input.targetFormat === "JPEG" || input.targetFormat === "WEBP") {
    args.push("-quality", "95");
  }

  return args;
}

export interface BrightenImageResult {
  outputPath: string;
  format: BlurOutputFormat;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  hasAlpha: boolean;
  warnings: string[];
}

export async function brightenImage(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: BrightenImageOptions;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<BrightenImageResult> {
  assertSafeLocalImagePath(input.inputPath);
  const warnings: string[] = [];

  input.onProgress?.(10, "Inspecting image...");
  const sourceInfo = await inspectImage(input.inputPath, {
    magickPath: input.magickPath,
  });

  if (sourceInfo.frameCount > 1) {
    warnings.push(
      `This file contains ${sourceInfo.frameCount} frames/pages. Only the first frame was adjusted.`,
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

  if (coreFormat === "JPEG") {
    warnings.push("JPEG is a lossy format; re-encoding may slightly alter pixel values.");
  }

  const meta = IMAGE_FORMAT_META[coreFormat];
  const ext = meta.extensions[0];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${ext}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${ext}`);

  const args = buildBrightenArgs({
    sourcePath: input.inputPath,
    sourceInfo,
    targetFormat: coreFormat,
    options: input.options,
  });

  input.onProgress?.(40, "Adjusting brightness and contrast...");
  const verified = await runMagickAtomic(args, tempOutputPath, finalOutputPath, {
    expectedFormat: coreFormat,
    magickPath: input.magickPath,
    timeoutMs: 60_000,
    signal: input.signal,
  });

  input.onProgress?.(100, "Adjustment complete.");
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
