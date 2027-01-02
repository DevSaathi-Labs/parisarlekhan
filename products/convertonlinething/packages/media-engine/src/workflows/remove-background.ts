import type {
  RemoveBackgroundOptions,
  RemoveBgOutputFormat,
} from "@convertonlinething/shared";
import type { SegmentationProvider } from "../segmentation/provider";
import { changeBackground } from "./change-background";

export interface RemoveBackgroundResult {
  outputPath: string;
  format: RemoveBgOutputFormat;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  hasAlpha: boolean;
  modelId: string;
  warnings: string[];
}

/**
 * Isolates the foreground subject onto a real transparent alpha channel (PNG or WebP).
 * Reuses the exact same local SegmentationProvider and ImageMagick mask pipeline as
 * `changeBackground()`, never flattening onto white and never using a placeholder mask.
 */
export async function removeBackground(input: {
  inputPath: string;
  outputDir: string;
  outputBaseName: string;
  options: RemoveBackgroundOptions;
  provider?: SegmentationProvider;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<RemoveBackgroundResult> {
  const result = await changeBackground({
    inputPath: input.inputPath,
    outputDir: input.outputDir,
    outputBaseName: input.outputBaseName,
    provider: input.provider,
    magickPath: input.magickPath,
    signal: input.signal,
    onProgress: input.onProgress,
    options: {
      backgroundMode: "transparent",
      backgroundColor: "#FFFFFF",
      edgeFeather: input.options.edgeFeather,
      bgScalePercent: 100,
      subjectScalePercent: 100,
      subjectOffsetX: 0,
      subjectOffsetY: 0,
      outputFormat: input.options.outputFormat,
      stripMetadata: input.options.stripMetadata,
      outputFilename: input.options.outputFilename,
    },
  });

  if (!result.hasAlpha) {
    throw new Error(
      `Background removal output (${result.format.toUpperCase()}) did not preserve a transparency alpha channel.`,
    );
  }

  return {
    outputPath: result.outputPath,
    format: input.options.outputFormat,
    mimeType: result.mimeType,
    extension: result.extension,
    width: result.width,
    height: result.height,
    hasAlpha: result.hasAlpha,
    modelId: result.modelId,
    warnings: result.warnings,
  };
}
