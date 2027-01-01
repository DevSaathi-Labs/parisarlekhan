import fsp from "node:fs/promises";
import path from "node:path";
import {
  assertSafeLocalImagePath,
  formatSupportsAlpha,
  IMAGE_FORMAT_META,
  type BlurOutputFormat,
  type CompressImageOptions,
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

export function buildCompressArgs(input: {
  sourcePath: string;
  sourceInfo: ImageInspectionResult;
  targetFormat: CoreImageFormat;
  options: CompressImageOptions;
}): string[] {
  const { targetFormat, options, sourceInfo } = input;
  const preserveAnimation = targetFormat === "GIF" && sourceInfo.frameCount > 1;
  const inputRef = preserveAnimation ? input.sourcePath : `${input.sourcePath}[0]`;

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

  const args: string[] = [inputRef, ...policyArgs];

  if (options.maxDimension) {
    args.push("-filter", "Lanczos", "-resize", `${options.maxDimension}x${options.maxDimension}>`);
  }

  const safeQuality = Math.min(100, Math.max(10, Math.round(options.quality)));

  switch (targetFormat) {
    case "JPEG":
      args.push("-quality", String(safeQuality), "-interlace", "Plane");
      if (options.jpegChroma420) {
        args.push("-sampling-factor", "4:2:0");
      }
      break;
    case "WEBP":
      if (options.webpLossless) {
        args.push("-define", "webp:lossless=true", "-quality", "90");
      } else {
        args.push("-quality", String(safeQuality));
      }
      break;
    case "PNG":
      args.push("-define", "png:compression-level=9");
      if (options.pngQuantize) {
        args.push("-dither", "FloydSteinberg", "-colors", String(options.pngColors));
      }
      break;
    case "TIFF":
      args.push("-compress", "LZW");
      break;
    case "GIF":
      if (preserveAnimation) {
        args.push("-coalesce", "-layers", "Optimize");
      } else {
        args.push("-layers", "Optimize");
      }
      break;
    case "BMP":
      // BMP is uncompressed; no lossy quality flag applies.
      break;
  }

  return args;
}

export interface CompressImageResult {
  outputPath: string;
  format: BlurOutputFormat;
  mimeType: string;
  extension: string;
  inputSizeBytes: number;
  outputSizeBytes: number;
  width: number;
  height: number;
  hasAlpha: boolean;
  frameCount: number;
  warnings: string[];
}

export async function compressImage(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: CompressImageOptions;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<CompressImageResult> {
  assertSafeLocalImagePath(input.inputPath);
  const warnings: string[] = [];
  const inputStat = await fsp.stat(input.inputPath);

  input.onProgress?.(10, "Inspecting image...");
  const sourceInfo = await inspectImage(input.inputPath, {
    magickPath: input.magickPath,
  });

  const chosenFormat: BlurOutputFormat =
    input.options.outputFormat ?? chooseDefaultBlurFormat(sourceInfo);
  const coreFormat = chosenFormat.toUpperCase() as CoreImageFormat;

  const caps = await detectImageFormatCapabilities(input.magickPath);
  if (!isImageFormatDirectionSupported(caps, coreFormat, "write")) {
    throw new Error(
      `Output format ${coreFormat} is not supported by the installed ImageMagick build.`,
    );
  }

  if (sourceInfo.frameCount > 1 && coreFormat !== "GIF") {
    warnings.push(
      `Source has ${sourceInfo.frameCount} frames/pages; converting to ${coreFormat} kept only the first frame.`,
    );
  }

  if (sourceInfo.hasAlpha && !formatSupportsAlpha(coreFormat)) {
    warnings.push(
      `${coreFormat} does not support transparency; alpha was flattened onto ${input.options.matteColor}.`,
    );
  }

  if (coreFormat === "BMP") {
    warnings.push("BMP is uncompressed and typically does not reduce file size.");
  }

  const meta = IMAGE_FORMAT_META[coreFormat];
  const ext = meta.extensions[0];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${ext}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${ext}`);

  const args = buildCompressArgs({
    sourcePath: input.inputPath,
    sourceInfo,
    targetFormat: coreFormat,
    options: input.options,
  });

  input.onProgress?.(45, `Compressing to ${coreFormat}...`);
  const verified = await runMagickAtomic(args, tempOutputPath, finalOutputPath, {
    expectedFormat: coreFormat,
    magickPath: input.magickPath,
    timeoutMs: 90_000,
    signal: input.signal,
  });

  const outStat = await fsp.stat(finalOutputPath);
  if (outStat.size >= inputStat.size) {
    warnings.push(
      "The compressed output is larger than or equal to the original file. Try lowering quality or choosing a more efficient format.",
    );
  }

  input.onProgress?.(100, "Compression complete.");
  return {
    outputPath: finalOutputPath,
    format: chosenFormat,
    mimeType: meta.mimeType,
    extension: ext,
    inputSizeBytes: inputStat.size,
    outputSizeBytes: outStat.size,
    width: verified.width,
    height: verified.height,
    hasAlpha: verified.hasAlpha,
    frameCount: verified.frameCount,
    warnings,
  };
}
