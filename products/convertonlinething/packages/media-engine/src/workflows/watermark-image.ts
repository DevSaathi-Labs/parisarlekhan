import path from "node:path";
import {
  assertSafeLocalImagePath,
  formatSupportsAlpha,
  IMAGE_FORMAT_META,
  type BlurOutputFormat,
  type CoreImageFormat,
  type ImageInspectionResult,
  type WatermarkImageOptions,
  type WatermarkPosition,
} from "@convertonlinething/shared";
import {
  detectImageFormatCapabilities,
  isImageFormatDirectionSupported,
} from "../imagemagick/capabilities";
import { inspectImage, runMagickAtomic } from "../imagemagick/image";
import { buildImageMetadataPolicyArgs } from "../imagemagick/metadata-policy";
import { chooseDefaultBlurFormat } from "./blur-image";
import { getOrientedDimensions } from "./cut-image";

const GRAVITY_MAP: Record<WatermarkPosition, string> = {
  "top-left": "NorthWest",
  "top-center": "North",
  "top-right": "NorthEast",
  center: "Center",
  "bottom-left": "SouthWest",
  "bottom-center": "South",
  "bottom-right": "SouthEast",
};

/**
 * Sanitizes watermark text to prevent ImageMagick `%` format-escape expansion,
 * `@` file-inclusion syntax, or draw-string quote injection.
 */
export function sanitizeWatermarkText(raw: string): string {
  return raw
    .replace(/[\r\n\t\0]+/g, " ")
    .replace(/^@+/, "")
    .replace(/%/g, "%%")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .trim()
    .slice(0, 120);
}

export function hexToRgba(hex: string, opacity: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const a = Math.min(1, Math.max(0.05, opacity));
  return `rgba(${r},${g},${b},${a.toFixed(2)})`;
}

export function buildWatermarkArgs(input: {
  sourcePath: string;
  sourceInfo: ImageInspectionResult;
  logoPath?: string;
  targetFormat: CoreImageFormat;
  options: WatermarkImageOptions;
}): string[] {
  const oriented = getOrientedDimensions(input.sourceInfo);
  const marginPx = Math.round((Math.min(oriented.width, oriented.height) * input.options.marginPercent) / 100);
  const gravity = GRAVITY_MAP[input.options.position];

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

  if (input.options.type === "logo") {
    if (!input.logoPath) {
      throw new Error("A logo image is required when watermark type is logo.");
    }
    assertSafeLocalImagePath(input.logoPath);
    const logoWidthPx = Math.max(16, Math.round((oriented.width * input.options.logoScalePercent) / 100));
    const dissolvePct = Math.round(Math.min(1, Math.max(0.05, input.options.opacity)) * 100);

    args.push(
      "(",
      `${input.logoPath}[0]`,
      "-auto-orient",
      "-colorspace",
      "sRGB",
      "-resize",
      `${logoWidthPx}x`,
      ")",
      "-gravity",
      gravity,
      "-geometry",
      `+${marginPx}+${marginPx}`,
      "-define",
      `compose:args=${dissolvePct},100`,
      "-compose",
      "Dissolve",
      "-composite",
    );
  } else {
    const safeText = sanitizeWatermarkText(input.options.text);
    if (!safeText) {
      throw new Error("Watermark text cannot be empty.");
    }
    const pointSize = Math.max(12, Math.round((oriented.height * input.options.fontSizePercent) / 100));
    const fillRgba = hexToRgba(input.options.textColor, input.options.opacity);

    args.push(
      "-gravity",
      gravity,
      "-font",
      input.options.font === "sans-serif" ? "DejaVu-Sans" : input.options.font,
      "-pointsize",
      String(pointSize),
      "-fill",
      fillRgba,
      "-annotate",
      `+${marginPx}+${marginPx}`,
      safeText,
    );
  }

  if (input.targetFormat === "JPEG" || input.targetFormat === "WEBP") {
    args.push("-quality", "95");
  }

  return args;
}

export interface WatermarkImageResult {
  outputPath: string;
  format: BlurOutputFormat;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  hasAlpha: boolean;
  warnings: string[];
}

export async function watermarkImage(input: {
  inputPath: string;
  logoPath?: string;
  outputDir: string;
  outputBaseName: string;
  options: WatermarkImageOptions;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<WatermarkImageResult> {
  assertSafeLocalImagePath(input.inputPath);
  const warnings: string[] = [];

  input.onProgress?.(10, "Inspecting base image...");
  const sourceInfo = await inspectImage(input.inputPath, {
    magickPath: input.magickPath,
  });

  if (input.options.type === "logo") {
    if (!input.logoPath) {
      throw new Error("A logo image file is required for logo watermarks.");
    }
    await inspectImage(input.logoPath, { magickPath: input.magickPath });
  }

  if (sourceInfo.frameCount > 1) {
    warnings.push(
      `This file contains ${sourceInfo.frameCount} frames/pages. Only the first frame was watermarked.`,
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

  const args = buildWatermarkArgs({
    sourcePath: input.inputPath,
    sourceInfo,
    logoPath: input.logoPath,
    targetFormat: coreFormat,
    options: input.options,
  });

  input.onProgress?.(40, "Applying watermark...");
  const verified = await runMagickAtomic(args, tempOutputPath, finalOutputPath, {
    expectedFormat: coreFormat,
    magickPath: input.magickPath,
    timeoutMs: 60_000,
    signal: input.signal,
  });

  input.onProgress?.(100, "Watermark applied.");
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
