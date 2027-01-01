import fsp from "node:fs/promises";
import path from "node:path";
import {
  assertSafeLocalImagePath,
  formatSupportsAlpha,
  IMAGE_FORMAT_META,
  type ChangeBackgroundOptions,
  type ChangeBgOutputFormat,
  type CoreImageFormat,
} from "@convertonlinething/shared";
import {
  detectImageFormatCapabilities,
  isImageFormatDirectionSupported,
} from "../imagemagick/capabilities";
import { inspectImage, runMagickAtomic } from "../imagemagick/image";
import {
  getConfiguredSegmentationProvider,
  type SegmentationProvider,
} from "../segmentation/provider";

export interface ChangeBackgroundResult {
  outputPath: string;
  format: ChangeBgOutputFormat;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  hasAlpha: boolean;
  modelId: string;
  warnings: string[];
}

/**
 * Pure ImageMagick argument builder that applies a verified grayscale foreground
 * alpha mask (produced by a real local segmentation model) onto a solid color,
 * transparent canvas, or uploaded background image.
 */
export function buildChangeBackgroundArgs(input: {
  sourcePath: string;
  maskPath: string;
  backgroundImagePath?: string;
  width: number;
  height: number;
  options: ChangeBackgroundOptions;
}): string[] {
  const { width, height, options } = input;
  const fgWidth = Math.max(1, Math.round((width * options.subjectScalePercent) / 100));
  const fgHeight = Math.max(1, Math.round((height * options.subjectScalePercent) / 100));
  const offsetX = Math.round((width * options.subjectOffsetX) / 100);
  const offsetY = Math.round((height * options.subjectOffsetY) / 100);
  const geometry = `${offsetX >= 0 ? "+" : ""}${offsetX}${offsetY >= 0 ? "+" : ""}${offsetY}`;

  // Build masked foreground layer: normalize orientation, apply optional edge feathering to mask.
  const maskBranch: string[] = [input.maskPath, "-auto-orient", "-colorspace", "Gray", "-resize", `${width}x${height}!`];
  if (options.edgeFeather > 0) {
    maskBranch.push("-gaussian-blur", `0x${options.edgeFeather.toFixed(1)}`);
  }

  const fgBranch: string[] = [
    "(",
    input.sourcePath,
    "-auto-orient",
    "(",
    ...maskBranch,
    ")",
    "-alpha",
    "off",
    "-compose",
    "CopyOpacity",
    "-composite",
  ];
  if (options.subjectScalePercent !== 100) {
    fgBranch.push("-resize", `${fgWidth}x${fgHeight}!`);
  }
  fgBranch.push(")");

  const args: string[] = [];

  if (options.backgroundMode === "transparent") {
    args.push("-size", `${width}x${height}`, "xc:none", ...fgBranch, "-gravity", "Center", "-geometry", geometry, "-compose", "Over", "-composite");
  } else if (options.backgroundMode === "image" && input.backgroundImagePath) {
    const bgW = Math.max(width, Math.round((width * options.bgScalePercent) / 100));
    const bgH = Math.max(height, Math.round((height * options.bgScalePercent) / 100));
    args.push(
      "(",
      input.backgroundImagePath,
      "-auto-orient",
      "-resize",
      `${bgW}x${bgH}^`,
      "-gravity",
      "Center",
      "-extent",
      `${width}x${height}`,
      ")",
      ...fgBranch,
      "-gravity",
      "Center",
      "-geometry",
      geometry,
      "-compose",
      "Over",
      "-composite",
    );
  } else {
    args.push(
      "-size",
      `${width}x${height}`,
      `xc:${options.backgroundColor}`,
      ...fgBranch,
      "-gravity",
      "Center",
      "-geometry",
      geometry,
      "-compose",
      "Over",
      "-composite",
    );
  }

  if (options.stripMetadata) {
    args.push("+profile", "!icc,*");
  }

  const targetUpper = options.outputFormat.toUpperCase();
  if (targetUpper === "JPEG") {
    args.push("-quality", "92");
  } else if (targetUpper === "WEBP") {
    if (options.backgroundMode === "transparent") {
      args.push("-define", "webp:lossless=true", "-quality", "90");
    } else {
      args.push("-quality", "92");
    }
  } else if (targetUpper === "PNG") {
    args.push("-define", "png:compression-level=6");
  }

  return args;
}

export async function changeBackground(input: {
  inputPath: string;
  backgroundImagePath?: string;
  outputDir: string;
  outputBaseName: string;
  options: ChangeBackgroundOptions;
  provider?: SegmentationProvider;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<ChangeBackgroundResult> {
  assertSafeLocalImagePath(input.inputPath);
  if (input.backgroundImagePath) {
    assertSafeLocalImagePath(input.backgroundImagePath);
  }

  const provider = input.provider ?? getConfiguredSegmentationProvider();
  if (!provider || !(await provider.isAvailable())) {
    throw new Error(
      "Local segmentation model is not installed or configured on this processor. No placeholder mask or remote API is used (see docs/IMAGE_SEGMENTATION.md).",
    );
  }

  const warnings: string[] = [];
  input.onProgress?.(10, "Inspecting source photo...");
  const sourceInfo = await inspectImage(input.inputPath, {
    magickPath: input.magickPath,
  });

  if (input.options.backgroundMode === "image" && !input.backgroundImagePath) {
    throw new Error("Upload a background image when background mode is set to image.");
  }

  if (
    input.options.backgroundMode === "transparent" &&
    !formatSupportsAlpha(input.options.outputFormat.toUpperCase())
  ) {
    throw new Error(
      `${input.options.outputFormat.toUpperCase()} does not support transparency. Choose PNG or WebP for a transparent background.`,
    );
  }

  const coreFormat = input.options.outputFormat.toUpperCase() as CoreImageFormat;
  const caps = await detectImageFormatCapabilities(input.magickPath);
  if (!isImageFormatDirectionSupported(caps, coreFormat, "write")) {
    throw new Error(
      `Target format ${coreFormat} is not supported by the installed ImageMagick build.`,
    );
  }

  input.onProgress?.(30, `Running local segmentation (${provider.modelName})...`);
  const maskOutputPath = path.join(input.outputDir, `${input.outputBaseName}-mask.png`);
  try {
    const segResult = await provider.segmentForeground({
      inputPath: input.inputPath,
      maskOutputPath,
      signal: input.signal,
    });

    const maskInfo = await inspectImage(segResult.maskPath, {
      magickPath: input.magickPath,
    });
    if (maskInfo.width <= 0 || maskInfo.height <= 0) {
      throw new Error("Segmentation model returned an invalid mask image.");
    }

    const orientedSwap =
      sourceInfo.orientation &&
      /Left|Right/i.test(sourceInfo.orientation);
    const width = orientedSwap ? sourceInfo.height : sourceInfo.width;
    const height = orientedSwap ? sourceInfo.width : sourceInfo.height;

    warnings.push(
      "Automated segmentation may require manual refinement around fine hair, fur, glass, motion blur, or low-contrast edges.",
    );

    const meta = IMAGE_FORMAT_META[coreFormat];
    const ext = meta.extensions[0];
    const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${ext}`);
    const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${ext}`);

    const args = buildChangeBackgroundArgs({
      sourcePath: input.inputPath,
      maskPath: segResult.maskPath,
      backgroundImagePath: input.backgroundImagePath,
      width,
      height,
      options: input.options,
    });

    input.onProgress?.(70, "Compositing subject onto new background...");
    const verified = await runMagickAtomic(args, tempOutputPath, finalOutputPath, {
      expectedFormat: coreFormat,
      magickPath: input.magickPath,
      timeoutMs: 60_000,
      signal: input.signal,
    });

    input.onProgress?.(100, "Background replacement complete.");
    return {
      outputPath: finalOutputPath,
      format: input.options.outputFormat,
      mimeType: meta.mimeType,
      extension: ext,
      width: verified.width,
      height: verified.height,
      hasAlpha: verified.hasAlpha,
      modelId: segResult.modelId,
      warnings,
    };
  } finally {
    await fsp.rm(maskOutputPath, { force: true });
  }
}
