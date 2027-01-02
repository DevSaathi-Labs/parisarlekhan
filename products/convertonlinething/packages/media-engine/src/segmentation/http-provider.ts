import fsp from "node:fs/promises";
import path from "node:path";
import type { SegmentationMaskResult, SegmentationProvider } from "./provider";

export interface HttpSegmentationProviderOptions {
  baseUrl: string;
  token?: string;
  timeoutMs?: number;
}

/**
 * Calls the self-hosted Apache-2.0 u2netp segmentation sidecar
 * (`apps/segmentation`) over HTTP without sending user images to any
 * third-party or paid external inference API.
 */
export class HttpSegmentationProvider implements SegmentationProvider {
  readonly id = "u2netp-onnx-sidecar";
  readonly modelName = "U²-Netp (ONNX)";
  readonly license = "Apache-2.0";

  private readonly baseUrl: string;
  private readonly token?: string;
  private readonly timeoutMs: number;

  constructor(options: HttpSegmentationProviderOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.token = options.token?.trim() || undefined;
    this.timeoutMs = options.timeoutMs ?? 60_000;
  }

  async isAvailable(): Promise<boolean> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5_000);
    try {
      const res = await fetch(`${this.baseUrl}/health`, {
        signal: controller.signal,
      });
      if (!res.ok) return false;
      const body = (await res.json().catch(() => ({}))) as {
        status?: string;
        modelAvailable?: boolean;
      };
      return body.status === "ok" && body.modelAvailable === true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async segmentForeground(input: {
    inputPath: string;
    maskOutputPath: string;
    signal?: AbortSignal;
  }): Promise<SegmentationMaskResult> {
    const fileBytes = await fsp.readFile(input.inputPath);
    const ext = path.extname(input.inputPath).toLowerCase();
    const mime =
      ext === ".png"
        ? "image/png"
        : ext === ".webp"
          ? "image/webp"
          : "image/jpeg";

    const form = new FormData();
    form.append("image", new Blob([fileBytes], { type: mime }), `input${ext || ".png"}`);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onParentAbort = () => controller.abort();
    input.signal?.addEventListener("abort", onParentAbort, { once: true });

    try {
      const headers: Record<string, string> = {};
      if (this.token) headers.Authorization = `Bearer ${this.token}`;

      const res = await fetch(`${this.baseUrl}/v1/segment`, {
        method: "POST",
        headers,
        body: form,
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`Segmentation sidecar returned HTTP ${res.status}.`);
      }

      const maskBytes = Buffer.from(await res.arrayBuffer());
      if (maskBytes.length === 0) {
        throw new Error("Segmentation sidecar returned an empty mask.");
      }

      await fsp.writeFile(input.maskOutputPath, maskBytes);
      return {
        maskPath: input.maskOutputPath,
        modelId: res.headers.get("x-model-id") ?? this.id,
        license: res.headers.get("x-model-license") ?? this.license,
      };
    } finally {
      clearTimeout(timer);
      input.signal?.removeEventListener("abort", onParentAbort);
    }
  }
}
