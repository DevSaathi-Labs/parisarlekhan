import path from "node:path";
import {
  assertSafeLocalImagePath,
  formatSupportsAlpha,
  IMAGE_FORMAT_META,
  IMAGE_RESOURCE_LIMITS,
  MERGE_IMAGES_MAX_COUNT,
  MERGE_IMAGES_MIN_COUNT,
  type BlurOutputFormat,
  type CoreImageFormat,
  type ImageInspectionResult,
  type MergeImagesOptions,
} from "@convertonlinething/shared";
import {
  detectImageFormatCapabilities,
  isImageFormatDirectionSupported,
} from "../imagemagick/capabilities";
import { inspectImage, runMagickAtomic } from "../imagemagick/image";
import { getOrientedDimensions } from "./cut-image";

export interface MergeLayoutPlan {
  rows: number;
  cols: number;
  cellWidth: number;
  cellHeight: number;
  estimatedWidth: number;
  estimatedHeight: number;
}

export function calculateMergeLayout(
  sizes: { width: number; height: number }[],
  options: Pick<MergeImagesOptions, "layout" | "columns" | "gapPx" | "paddingPx">,
): MergeLayoutPlan {
  const count = sizes.length;
  const maxW = Math.max(...sizes.map((s) => s.width));
  const maxH = Math.max(...sizes.map((s) => s.height));

  let cols = count;
  let rows = 1;
  if (options.layout === "vertical") {
    cols = 1;
    rows = count;
  } else if (options.layout === "grid") {
    cols = options.columns
      ? Math.max(1, Math.min(count, options.columns))
      : Math.ceil(Math.sqrt(count));
    rows = Math.ceil(count / cols);
  }

  const estimatedWidth =
    cols * maxW + Math.max(0, cols - 1) * options.gapPx + options.paddingPx * 2;
  const estimatedHeight =
    rows * maxH + Math.max(0, rows - 1) * options.gapPx + options.paddingPx * 2;

  return {
    rows,
    cols,
    cellWidth: maxW,
    cellHeight: maxH,
    estimatedWidth,
    estimatedHeight,
  };
}

export function buildMergeArgs(input: {
  imagePaths: string[];
  plan: MergeLayoutPlan;
  targetFormat: CoreImageFormat;
  options: MergeImagesOptions;
}): string[] {
  const { plan, options, targetFormat } = input;
  const bg =
    options.transparentBackground && formatSupportsAlpha(targetFormat)
      ? "none"
      : options.backgroundColor;

  const args: string[] = [];

  if (options.stripMetadata) {
    args.push("-define", "profile:keep=icc", "+profile", "!icc,*");
  }

  for (let r = 0; r < plan.rows; r += 1) {
    args.push("(");
    const start = r * plan.cols;
    const end = Math.min(input.imagePaths.length, start + plan.cols);
    for (let i = start; i < end; i += 1) {
      const p = input.imagePaths[i];
      assertSafeLocalImagePath(p);
      // Preserve aspect ratio within uniform cell; normalize orientation & colorspace; pad with bg (never stretch).
      args.push(
        "(",
        `${p}[0]`,
        "-auto-orient",
        "-colorspace",
        "sRGB",
        "-resize",
        `${plan.cellWidth}x${plan.cellHeight}>`,
        "-background",
        bg,
        "-gravity",
        "center",
        "-extent",
        `${plan.cellWidth}x${plan.cellHeight}`,
        ...(!formatSupportsAlpha(targetFormat) ? ["-alpha", "remove", "-alpha", "off"] : []),
        ")",
      );
      if (i < end - 1 && options.gapPx > 0) {
        args.push("(", "-size", `${options.gapPx}x${plan.cellHeight}`, `xc:${bg}`, ")");
      }
    }
    args.push("+append", ")");
    if (r < plan.rows - 1 && options.gapPx > 0) {
      args.push("(", "-size", `1x${options.gapPx}`, `xc:${bg}`, ")");
    }
  }

  args.push("-background", bg, "-append");

  if (options.paddingPx > 0) {
    args.push("-bordercolor", bg, "-border", `${options.paddingPx}x${options.paddingPx}`);
  }

  args.push("+repage");

  if (targetFormat === "JPEG" || targetFormat === "WEBP") {
    args.push("-quality", "95");
  }

  return args;
}

export interface MergeImagesResult {
  outputPath: string;
  format: BlurOutputFormat;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  hasAlpha: boolean;
  warnings: string[];
}

export async function mergeImages(input: {
  imagePaths: string[];
  outputDir: string;
  outputBaseName: string;
  options: MergeImagesOptions;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<MergeImagesResult> {
  if (
    input.imagePaths.length < MERGE_IMAGES_MIN_COUNT ||
    input.imagePaths.length > MERGE_IMAGES_MAX_COUNT
  ) {
    throw new Error(
      `Provide between ${MERGE_IMAGES_MIN_COUNT} and ${MERGE_IMAGES_MAX_COUNT} images to merge.`,
    );
  }

  const warnings: string[] = [];
  input.onProgress?.(10, "Inspecting source images...");

  const infos: ImageInspectionResult[] = [];
  for (const p of input.imagePaths) {
    assertSafeLocalImagePath(p);
    infos.push(await inspectImage(p, { magickPath: input.magickPath }));
  }

  const orientedSizes = infos.map(getOrientedDimensions);
  const plan = calculateMergeLayout(orientedSizes, input.options);

  if (
    plan.estimatedWidth > IMAGE_RESOURCE_LIMITS.maxDimension ||
    plan.estimatedHeight > IMAGE_RESOURCE_LIMITS.maxDimension ||
    plan.estimatedWidth * plan.estimatedHeight > IMAGE_RESOURCE_LIMITS.maxPixels
  ) {
    throw new Error(
      `Merged canvas (${plan.estimatedWidth}×${plan.estimatedHeight}px) exceeds the maximum allowed resource limit. Use fewer or smaller images, or adjust layout/gap.`,
    );
  }

  const coreFormat = input.options.outputFormat.toUpperCase() as CoreImageFormat;
  const caps = await detectImageFormatCapabilities(input.magickPath);
  if (!isImageFormatDirectionSupported(caps, coreFormat, "write")) {
    throw new Error(
      `Output format ${coreFormat} is not supported by the installed ImageMagick build.`,
    );
  }

  if (input.options.transparentBackground && !formatSupportsAlpha(coreFormat)) {
    warnings.push(
      `${coreFormat} does not support transparency; background used ${input.options.backgroundColor}.`,
    );
  }

  const meta = IMAGE_FORMAT_META[coreFormat];
  const ext = meta.extensions[0];
  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp${ext}`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${ext}`);

  const args = buildMergeArgs({
    imagePaths: input.imagePaths,
    plan,
    targetFormat: coreFormat,
    options: input.options,
  });

  input.onProgress?.(45, `Merging ${input.imagePaths.length} images...`);
  const verified = await runMagickAtomic(args, tempOutputPath, finalOutputPath, {
    expectedFormat: coreFormat,
    magickPath: input.magickPath,
    timeoutMs: 90_000,
    signal: input.signal,
  });

  input.onProgress?.(100, "Merge complete.");
  return {
    outputPath: finalOutputPath,
    format: input.options.outputFormat,
    mimeType: meta.mimeType,
    extension: ext,
    width: verified.width,
    height: verified.height,
    hasAlpha: verified.hasAlpha,
    warnings,
  };
}
