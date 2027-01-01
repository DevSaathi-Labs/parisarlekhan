/**
 * Replaceable local foreground/background segmentation provider interface.
 *
 * No paid external API or unapproved remote inference service is allowed here.
 * See docs/IMAGE_SEGMENTATION.md for vetted open-source models and licensing
 * (recommended: U²-Net / u2netp under Apache 2.0 via onnxruntime-node).
 */
export interface SegmentationMaskResult {
  /** Absolute path to the generated grayscale alpha mask PNG (white = foreground, black = background). */
  maskPath: string;
  /** Provider/model identifier recorded for diagnostics (e.g. "u2netp-onnx"). */
  modelId: string;
  /** Model license identifier (e.g. "Apache-2.0"). */
  license: string;
}

export interface SegmentationProvider {
  readonly id: string;
  readonly modelName: string;
  readonly license: string;
  isAvailable(): Promise<boolean>;
  segmentForeground(input: {
    inputPath: string;
    maskOutputPath: string;
    signal?: AbortSignal;
  }): Promise<SegmentationMaskResult>;
}

let activeProvider: SegmentationProvider | null = null;

export function registerSegmentationProvider(provider: SegmentationProvider): void {
  activeProvider = provider;
}

export function clearSegmentationProvider(): void {
  activeProvider = null;
}

export function getConfiguredSegmentationProvider(): SegmentationProvider | null {
  return activeProvider;
}
