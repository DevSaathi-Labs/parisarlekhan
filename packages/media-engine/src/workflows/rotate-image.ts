import path from "node:path";
import {
  assertSafeLocalImagePath,
  formatSupportsAlpha,
  IMAGE_FORMAT_META,
  type BlurOutputFormat,
  type CoreImageFormat,
  type ImageInspectionResult,
  type RotateImageOptions,
} from "@convertonlinething/shared";
import {
  detectImageFormatCapabilities,
  isImageFormatDirectionSupported,
} from "../imagemagick/capabilities";
import { inspectImage, runMagickAtomic } from "../imagemagick/image";
import { buildImageMetadataPolicyArgs } from "../imagemagick/metadata-policy";
import { chooseDefaultBlurFormat } from "./blur-image";

export function isQuarterTurn(angle: number): boolean {
  const norm = ((angle % 360) + 360) % 360;
  return norm === 0 || norm === 90 || norm === 180 || norm === 270;
}

export function buildRotateArgs(input: {
  sourcePath: string;
  sourceInfo: ImageInspectionResult;
  targetFormat: CoreImageFormat;
  options: RotateImageOptions;
}): string[] {
  const { angle, flipHorizontal, flipVertical, transparentBackground, backgroundColor } =
    input.options;
  const targetSupportsAlpha = formatSupportsAlpha(input.targetFormat);
  const useTransparentCorners =
    !isQuarterTurn(angle) && transparentBackground && targetSupportsAlpha;

  const policyArgs = buildImageMetadataPolicyArgs(
    {
      orientation: "auto-orient",
      colorProfile: "preserve",
      metadata: input.options.stripMetadata ? "strip" : "preserve",
      alpha: targetSupportsAlpha ? "preserve" : "flatten",
      matteColor: backgroundColor,
    },
    input.targetFormat,
    input.sourceInfo.hasAlpha || useTransparentCorners,
  );

  const args: string[] = [`${input.sourcePath}[0]`, ...policyArgs];

  if (flipHorizontal) args.push("-flop");
  if (flipVertical) args.push("-flip");

  const normalizedAngle = ((angle % 360) + 360) % 360;
  if (normalizedAngle !== 0) {
    if (useTransparentCorners) {
      args.push("-alpha", "set", "-background", "none");
    } else {
      args.push("-background", backgroundColor);
    }
    args.push("-rotate", angle.toFixed(2), "+repage");
  }

  // Ensure EXIF orientation tag is reset to TopLeft (1) so viewers never double-rotate.
  args.push("-orient", "TopLeft");

  if (input.targetFormat === "JPEG" || input.targetFormat === "WEBP") {
    args.push("-quality", "95");
  }

  return args;
}

export interface RotateImageResult {
  outputPath: string;
  format: BlurOutputFormat;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  hasAlpha: boolean;
  warnings: string[];
}

export async function rotateImage(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: RotateImageOptions;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<RotateImageResult> {
  assertSafeLocalImagePath(input.inputPath);
  const warnings: string[] = [];

  input.onProgress?.(10, "Inspecting image...");
  const sourceInfo = await inspectImage(input.inputPath, {
    magickPath: input.magickPath,
  });

  if (sourceInfo.frameCount > 1) {
    warnings.push(
      `This file contains ${sourceInfo.frameCount} frames/pages. Only the first frame was rotated.`,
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

  if (!isQuarterTurn(input.options.angle) && !formatSupportsAlpha(coreFormat)) {
    warnings.push(
      `${coreFormat} does not support transparent corners; exposed areas were filled with ${input.options.backgroundColor}.`,
    );
  }

  const meta = IMAGE_FORMAT_META[coreFormat];
  const ext = meta.extensions[0];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${ext}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${ext}`);

  const args = buildRotateArgs({
    sourcePath: input.inputPath,
    sourceInfo,
    targetFormat: coreFormat,
    options: input.options,
  });

  input.onProgress?.(40, "Rotating image...");
  const verified = await runMagickAtomic(args, tempOutputPath, finalOutputPath, {
    expectedFormat: coreFormat,
    magickPath: input.magickPath,
    timeoutMs: 60_000,
    signal: input.signal,
  });

  input.onProgress?.(100, "Rotation complete.");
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
