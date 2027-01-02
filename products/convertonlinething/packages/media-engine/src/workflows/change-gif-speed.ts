import path from "node:path";
import {
  assertSafeLocalImagePath,
  IMAGE_RESOURCE_LIMITS,
  scaleGifDelayCs,
  type ChangeGifSpeedOptions,
} from "@convertonlinething/shared";
import { runBinary } from "../ffmpeg/runner";
import { inspectImage, runMagickAtomic } from "../imagemagick/image";

export interface ChangeGifSpeedResult {
  outputPath: string;
  mimeType: string;
  extension: string;
  format: string;
  width: number;
  height: number;
  frameCount: number;
  durationSeconds: number;
  warnings: string[];
}

/**
 * Pure ImageMagick argument builder that adjusts per-frame GIF delays in centiseconds
 * (GIF89a 1/100 s granularity), preserving frame order, transparency, and loop count.
 */
export function buildChangeGifSpeedArgs(input: {
  gifPath: string;
  frameDelaysCs: number[];
  options: ChangeGifSpeedOptions;
}): string[] {
  const { frameDelaysCs, options } = input;
  const scaledDelays = frameDelaysCs.map((d) => scaleGifDelayCs(d, options.speed));
  const args: string[] = [input.gifPath, "-coalesce"];

  const allSame = scaledDelays.every((d) => d === scaledDelays[0]);
  if (allSame && scaledDelays.length > 0) {
    args.push("-set", "delay", String(scaledDelays[0]));
  } else if (scaledDelays.length > 0) {
    for (let i = 0; i < scaledDelays.length; i++) {
      args.push("(", "-clone", String(i), "-set", "delay", String(scaledDelays[i]), ")");
    }
    args.push("-delete", `0-${scaledDelays.length - 1}`);
  }

  if (options.loopMode === "forever") {
    args.push("-loop", "0");
  } else if (options.loopMode === "once") {
    args.push("-loop", "1");
  }

  args.push("-layers", "Optimize");
  return args;
}

async function readGifFrameDelaysCs(
  gifPath: string,
  magickPath: string,
  signal?: AbortSignal,
): Promise<number[]> {
  const res = await runBinary(
    magickPath,
    [
      "identify",
      "-limit",
      "memory",
      IMAGE_RESOURCE_LIMITS.memoryLimit,
      "-limit",
      "map",
      IMAGE_RESOURCE_LIMITS.mapLimit,
      "-limit",
      "disk",
      IMAGE_RESOURCE_LIMITS.diskLimit,
      "-limit",
      "area",
      `${Math.floor(IMAGE_RESOURCE_LIMITS.maxPixels / 1_000_000)}MP`,
      "-limit",
      "time",
      String(IMAGE_RESOURCE_LIMITS.timeLimitSeconds),
      "-format",
      "%T\n",
      gifPath,
    ],
    {
      signal,
      timeoutMs: 30_000,
    },
  );
  const delays = res.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => Number.parseInt(line, 10))
    .filter((n) => Number.isFinite(n) && n >= 0);
  return delays;
}

export async function changeGifSpeed(input: {
  gifPath: string;
  outputDir: string;
  outputBaseName: string;
  options: ChangeGifSpeedOptions;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<ChangeGifSpeedResult> {
  assertSafeLocalImagePath(input.gifPath);
  const magickPath = input.magickPath ?? process.env.MAGICK_PATH ?? "magick";
  const warnings: string[] = [];

  input.onProgress?.(10, "Inspecting GIF frames and timing...");
  const info = await inspectImage(input.gifPath, { magickPath });
  if (info.format.toUpperCase() !== "GIF") {
    throw new Error(`Expected a GIF file, but detected ${info.format}.`);
  }
  if (info.frameCount <= 1) {
    throw new Error(
      "This GIF contains only 1 frame (static). Speed adjustment requires an animated GIF with 2 or more frames.",
    );
  }

  const rawDelays = await readGifFrameDelaysCs(input.gifPath, magickPath, input.signal);
  const delays =
    rawDelays.length === info.frameCount
      ? rawDelays
      : Array.from({ length: info.frameCount }, (_, i) => rawDelays[i] ?? 10);

  const scaledDelays = delays.map((d) => scaleGifDelayCs(d, input.options.speed));
  const clampedCount = scaledDelays.filter((d, i) => {
    const raw = Math.round((delays[i] > 0 ? delays[i] : 10) / input.options.speed);
    return d !== raw;
  }).length;
  if (clampedCount > 0) {
    warnings.push(
      `GIF delays use 1/100 s (centisecond) rounding with a 2 cs (20 ms) minimum; ${clampedCount} frame(s) were clamped for browser compatibility.`,
    );
  }

  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp.gif`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}.gif`);
  const args = buildChangeGifSpeedArgs({
    gifPath: input.gifPath,
    frameDelaysCs: delays,
    options: input.options,
  });

  input.onProgress?.(50, `Adjusting GIF speed to ${input.options.speed}×...`);
  const verified = await runMagickAtomic(args, tempOutputPath, finalOutputPath, {
    expectedFormat: "GIF",
    magickPath,
    timeoutMs: 90_000,
    signal: input.signal,
  });

  if (verified.frameCount !== info.frameCount) {
    warnings.push(
      `Optimizer changed frame count from ${info.frameCount} to ${verified.frameCount} (duplicate frames may have been merged).`,
    );
  }

  const outDelays = await readGifFrameDelaysCs(finalOutputPath, magickPath, input.signal).catch(
    () => scaledDelays,
  );
  const totalCs = outDelays.reduce((sum, d) => sum + (d > 0 ? d : 10), 0);

  input.onProgress?.(100, "GIF speed updated.");
  return {
    outputPath: finalOutputPath,
    mimeType: "image/gif",
    extension: ".gif",
    format: "gif",
    width: verified.width,
    height: verified.height,
    frameCount: verified.frameCount,
    durationSeconds: Number((totalCs / 100).toFixed(2)),
    warnings,
  };
}
