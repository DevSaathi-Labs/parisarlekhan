import path from "node:path";
import {
  assertSafeLocalImagePath,
  formatSupportsAlpha,
  IMAGE_FORMAT_META,
  type BlurOutputFormat,
  type ConvertImageOptions,
  type CoreImageFormat,
  type ImageInspectionResult,
} from "@convertonlinething/shared";
import {
  detectImageFormatCapabilities,
  isImageFormatDirectionSupported,
} from "../imagemagick/capabilities";
import { inspectImage, runMagickAtomic } from "../imagemagick/image";
import { buildImageMetadataPolicyArgs } from "../imagemagick/metadata-policy";

/**
 * Reusable ImageMagick argument builder shared by all standalone image format converters.
 */
export function buildConvertImageArgs(input: {
  sourcePath: string;
  sourceInfo: ImageInspectionResult;
  targetFormat: CoreImageFormat;
  options: ConvertImageOptions;
}): string[] {
  const { targetFormat, options, sourceInfo } = input;
  const frameIdx = Math.max(0, Math.min(sourceInfo.frameCount - 1, options.frameIndex));

  const policyArgs = buildImageMetadataPolicyArgs(
    {
      orientation: "auto-orient",
      colorProfile: "preserve",
      metadata: options.stripMetadata ? "strip" : "preserve",
      alpha: formatSupportsAlpha(targetFormat) ? "preserve" : "flatten",
      matteColor: options.matteColor,
    },
    targetFormat,
    sourceInfo.hasAlpha,
  );

  const args: string[] = [`${input.sourcePath}[${frameIdx}]`, ...policyArgs];

  const safeQuality = Math.min(100, Math.max(10, Math.round(options.quality)));

  if (targetFormat === "JPEG") {
    args.push("-quality", String(safeQuality), "-interlace", "Plane", "-sampling-factor", "4:2:0");
  } else if (targetFormat === "WEBP") {
    args.push("-quality", String(safeQuality));
  } else if (targetFormat === "PNG") {
    args.push("-define", "png:compression-level=6");
  } else if (targetFormat === "TIFF") {
    args.push("-compress", "LZW");
  } else if (targetFormat === "BMP") {
    args.push("-type", "TrueColor");
  }

  return args;
}

export interface ConvertImageResult {
  outputPath: string;
  format: BlurOutputFormat;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  hasAlpha: boolean;
  warnings: string[];
}

export async function convertImage(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: ConvertImageOptions;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<ConvertImageResult> {
  assertSafeLocalImagePath(input.inputPath);
  const warnings: string[] = [];

  input.onProgress?.(10, "Inspecting source image...");
  const sourceInfo = await inspectImage(input.inputPath, {
    magickPath: input.magickPath,
  });

  if (input.options.frameIndex >= sourceInfo.frameCount) {
    throw new Error(
      `Selected frame/page (${input.options.frameIndex + 1}) does not exist (source has ${sourceInfo.frameCount}).`,
    );
  }

  const coreFormat = input.options.targetFormat.toUpperCase() as CoreImageFormat;
  const caps = await detectImageFormatCapabilities(input.magickPath);
  if (!isImageFormatDirectionSupported(caps, coreFormat, "write")) {
    throw new Error(
      `Target format ${coreFormat} is not supported by the installed ImageMagick build.`,
    );
  }

  if (sourceInfo.frameCount > 1) {
    warnings.push(
      `Source has ${sourceInfo.frameCount} frames/pages; exported frame ${input.options.frameIndex + 1}.`,
    );
  }

  if (sourceInfo.hasAlpha && !formatSupportsAlpha(coreFormat)) {
    warnings.push(
      `${coreFormat} does not support transparency; alpha was flattened onto ${input.options.matteColor}.`,
    );
  }

  if (coreFormat === "JPEG") {
    warnings.push("JPEG is a lossy format; re-encoding cannot be lossless.");
  }

  if (coreFormat === "PNG") {
    const srcUpper = sourceInfo.format.toUpperCase();
    if (srcUpper === "JPEG" || srcUpper === "JPG") {
      warnings.push(
        "Converting from lossy JPEG to lossless PNG will not restore previously lost detail and may increase file size.",
      );
    } else if (srcUpper === "PNG") {
      warnings.push(
        "Source is already PNG; output was re-encoded losslessly without palette reduction.",
      );
    }
  }

  if (coreFormat === "GIF") {
    warnings.push(
      sourceInfo.frameCount > 1
        ? `GIF output uses a 256-color indexed palette with 1-bit transparency. Animated preservation is not yet enabled in GIF Converter (exported frame ${input.options.frameIndex + 1} of ${sourceInfo.frameCount}).`
        : "Created a single-frame GIF (256-color indexed palette, 1-bit transparency).",
    );
  }

  if (coreFormat === "WEBP") {
    warnings.push(
      `Exported as lossy WebP (quality ${Math.min(100, Math.max(10, Math.round(input.options.quality)))})${sourceInfo.frameCount > 1 ? `; animated WebP frame preservation is not yet enabled (exported frame ${input.options.frameIndex + 1} of ${sourceInfo.frameCount})` : ""}.`,
    );
  }

  if (coreFormat === "TIFF") {
    const depthNote = sourceInfo.bitDepth ? `${sourceInfo.bitDepth}-bit ` : "";
    warnings.push(
      `Exported as lossless LZW-compressed ${depthNote}TIFF${sourceInfo.frameCount > 1 ? ` (page ${input.options.frameIndex + 1} of ${sourceInfo.frameCount}; multipage TIFF export is not yet enabled)` : ""}.`,
    );
  }

  if (coreFormat === "BMP") {
    const estimatedBytes = sourceInfo.width * sourceInfo.height * 3;
    const maxBmpBytes = 100 * 1024 * 1024;
    if (estimatedBytes > maxBmpBytes) {
      throw new Error(
        `Estimated uncompressed BMP size (${Math.round(estimatedBytes / (1024 * 1024))} MiB) exceeds the 100 MiB safety limit.`,
      );
    }
    warnings.push("BMP is uncompressed 24-bit RGB; output files may be much larger than the source.");
  }

  const meta = IMAGE_FORMAT_META[coreFormat];
  const ext = meta.extensions[0];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${ext}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${ext}`);

  const args = buildConvertImageArgs({
    sourcePath: input.inputPath,
    sourceInfo,
    targetFormat: coreFormat,
    options: input.options,
  });

  input.onProgress?.(45, `Converting to ${coreFormat}...`);
  const verified = await runMagickAtomic(args, tempOutputPath, finalOutputPath, {
    expectedFormat: coreFormat,
    magickPath: input.magickPath,
    timeoutMs: 60_000,
    signal: input.signal,
  });

  input.onProgress?.(100, "Conversion complete.");
  return {
    outputPath: finalOutputPath,
    format: input.options.targetFormat,
    mimeType: meta.mimeType,
    extension: ext,
    width: verified.width,
    height: verified.height,
    hasAlpha: verified.hasAlpha,
    warnings,
  };
}
