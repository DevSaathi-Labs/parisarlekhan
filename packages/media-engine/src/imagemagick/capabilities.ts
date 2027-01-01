import {
  CORE_IMAGE_FORMATS,
  type CoreImageFormat,
} from "@convertonlinething/shared";
import { runBinary } from "../ffmpeg/runner";

export interface ImageFormatCapability {
  format: CoreImageFormat;
  canRead: boolean;
  canWrite: boolean;
  rawLine?: string;
}

export interface ImageMagickCapabilityReport {
  available: boolean;
  version?: string;
  formats: Record<CoreImageFormat, ImageFormatCapability>;
}

export async function getImageMagickVersion(
  magickPath: string = process.env.MAGICK_PATH ?? "magick",
): Promise<{ available: boolean; version?: string }> {
  try {
    const res = await runBinary(magickPath, ["-version"], { timeoutMs: 5000 });
    const firstLine = res.stdout.trim().split(/\r?\n/)[0];
    return { available: true, version: firstLine };
  } catch {
    return { available: false };
  }
}

function emptyCap(format: CoreImageFormat): ImageFormatCapability {
  return { format, canRead: false, canWrite: false };
}

export async function detectImageFormatCapabilities(
  magickPath: string = process.env.MAGICK_PATH ?? "magick",
): Promise<ImageMagickCapabilityReport> {
  const versionInfo = await getImageMagickVersion(magickPath);
  const formats: Record<CoreImageFormat, ImageFormatCapability> = {
    JPEG: emptyCap("JPEG"),
    BMP: emptyCap("BMP"),
    PNG: emptyCap("PNG"),
    TIFF: emptyCap("TIFF"),
    WEBP: emptyCap("WEBP"),
    GIF: emptyCap("GIF"),
  };

  if (!versionInfo.available) {
    return {
      available: false,
      formats,
    };
  }

  try {
    const res = await runBinary(magickPath, ["-list", "format"], { timeoutMs: 10_000 });
    for (const line of res.stdout.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9]+)\*?\s+[A-Z0-9-]+\s+([r-][w-][+-]?)\s/);
      if (!match) continue;
      const name = match[1].toUpperCase();
      const mode = match[2];
      const canRead = mode.includes("r");
      const canWrite = mode.includes("w");

      const key =
        name === "JPG" ? "JPEG" : (name as CoreImageFormat);
      if (key in formats) {
        formats[key] = {
          format: key,
          canRead: formats[key].canRead || canRead,
          canWrite: formats[key].canWrite || canWrite,
          rawLine: line.trim(),
        };
      }
    }
  } catch {
    // Keep conservative false defaults when format listing fails.
  }

  return {
    available: true,
    version: versionInfo.version,
    formats,
  };
}

export function isImageFormatDirectionSupported(
  report: ImageMagickCapabilityReport,
  format: CoreImageFormat,
  direction: "read" | "write",
): boolean {
  if (!report.available) return false;
  const entry = report.formats[format];
  if (!entry) return false;
  return direction === "read" ? entry.canRead : entry.canWrite;
}
