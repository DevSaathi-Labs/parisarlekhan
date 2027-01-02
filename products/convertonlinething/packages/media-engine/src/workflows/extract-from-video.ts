import fs from "node:fs/promises";
import path from "node:path";
import {
  EXTRACT_FRAME_MAX_COUNT,
  IMAGE_FORMAT_META,
  type CoreImageFormat,
  type ExtractFrameOutputFormat,
  type ExtractFromVideoOptions,
} from "@convertonlinething/shared";
import { runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";

export interface ExtractFromVideoResult {
  outputPath: string;
  mimeType: string;
  extension: string;
  format: string;
  frameCount: number;
  width?: number;
  height?: number;
  warnings: string[];
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Zero-dependency STORE-mode (uncompressed) PKZIP writer.
 * Ideal for already-compressed image outputs (PNG, JPEG, WebP).
 */
export function buildStoreZip(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, "/"), "utf8");
    const checksum = crc32(entry.data);
    const size = entry.data.length;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
    localHeader.writeUInt16LE(20, 4); // Version needed
    localHeader.writeUInt16LE(0, 6); // Flags
    localHeader.writeUInt16LE(0, 8); // Compression: STORE
    localHeader.writeUInt16LE(0, 10); // Mod time
    localHeader.writeUInt16LE(0, 12); // Mod date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(size, 18);
    localHeader.writeUInt32LE(size, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // Extra length

    localParts.push(localHeader, nameBuf, entry.data);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // Central dir signature
    centralHeader.writeUInt16LE(20, 4); // Version made by
    centralHeader.writeUInt16LE(20, 6); // Version needed
    centralHeader.writeUInt16LE(0, 8); // Flags
    centralHeader.writeUInt16LE(0, 10); // STORE
    centralHeader.writeUInt16LE(0, 12); // Mod time
    centralHeader.writeUInt16LE(0, 14); // Mod date
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(size, 20);
    centralHeader.writeUInt32LE(size, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // Extra len
    centralHeader.writeUInt16LE(0, 32); // Comment len
    centralHeader.writeUInt16LE(0, 34); // Disk start
    centralHeader.writeUInt16LE(0, 36); // Internal attrs
    centralHeader.writeUInt32LE(0, 38); // External attrs
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + size;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // EOCD signature
  eocd.writeUInt16LE(0, 4); // Disk number
  eocd.writeUInt16LE(0, 6); // Central dir start disk
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20); // Comment len

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function getFormatCodecArgs(format: ExtractFrameOutputFormat, quality: number): string[] {
  if (format === "jpeg") {
    // Map UI 10–100 to FFmpeg MJPEG qscale 2 (best) to 31 (lowest).
    const qscale = Math.max(2, Math.min(31, Math.round(31 - ((quality - 10) / 90) * 29)));
    return ["-q:v", String(qscale)];
  }
  if (format === "webp") {
    return ["-quality", String(quality)];
  }
  return ["-compression_level", "6"];
}

/**
 * Builds accurate two-stage FFmpeg seeking args for a single video frame:
 * fast input seek to `max(0, t - 2s)`, followed by accurate output seek for the remainder.
 */
export function buildSingleFrameArgs(input: {
  videoPath: string;
  outputPath: string;
  timestampSeconds: number;
  outputFormat: ExtractFrameOutputFormat;
  quality: number;
}): string[] {
  const target = Math.max(0, input.timestampSeconds);
  const coarse = Math.max(0, target - 2);
  const fine = Math.max(0, target - coarse);

  return [
    "-y",
    "-ss",
    coarse.toFixed(3),
    "-i",
    input.videoPath,
    "-ss",
    fine.toFixed(3),
    "-map",
    "0:v:0",
    "-an",
    "-sn",
    "-dn",
    "-frames:v",
    "1",
    ...getFormatCodecArgs(input.outputFormat, input.quality),
    input.outputPath,
  ];
}

/**
 * Builds FFmpeg args to extract bounded sequential frames at a fixed interval.
 */
export function buildIntervalFramesArgs(input: {
  videoPath: string;
  outputPattern: string;
  intervalSeconds: number;
  maxFrames: number;
  outputFormat: ExtractFrameOutputFormat;
  quality: number;
}): string[] {
  const capped = Math.max(1, Math.min(EXTRACT_FRAME_MAX_COUNT, input.maxFrames));
  const fpsExpr = `1/${Math.max(0.25, input.intervalSeconds)}`;

  return [
    "-y",
    "-i",
    input.videoPath,
    "-map",
    "0:v:0",
    "-an",
    "-sn",
    "-dn",
    "-vf",
    `fps=${fpsExpr}`,
    "-frames:v",
    String(capped),
    ...getFormatCodecArgs(input.outputFormat, input.quality),
    input.outputPattern,
  ];
}

export async function extractFromVideo(input: {
  videoPath: string;
  outputDir: string;
  outputBaseName: string;
  options: ExtractFromVideoOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<ExtractFromVideoResult> {
  const warnings: string[] = [];
  input.onProgress?.(10, "Inspecting video streams...");

  const probe = await probeMedia(input.videoPath, { ffprobePath: input.ffprobePath });
  const videoStream = (probe.streams ?? []).find((s) => s.codec_type === "video");
  if (!videoStream) {
    throw new Error("This file does not contain a usable video stream.");
  }

  const duration = Number(probe.format?.duration ?? 0);
  const coreFormat = input.options.outputFormat.toUpperCase() as CoreImageFormat;
  const meta = IMAGE_FORMAT_META[coreFormat];
  const ext = meta.extensions[0];

  if (input.options.mode === "single") {
    const safeTimestamp = Math.max(0, input.options.timestampSeconds);
    if (duration > 0 && safeTimestamp > duration) {
      throw new Error(
        `Requested timestamp (${safeTimestamp.toFixed(2)}s) exceeds video duration (${duration.toFixed(2)}s).`,
      );
    }

    const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}${ext}`);
    const args = buildSingleFrameArgs({
      videoPath: input.videoPath,
      outputPath: finalOutputPath,
      timestampSeconds: safeTimestamp,
      outputFormat: input.options.outputFormat,
      quality: input.options.quality,
    });

    input.onProgress?.(45, `Extracting frame at ${safeTimestamp.toFixed(2)}s...`);
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      signal: input.signal,
      timeoutMs: 60_000,
    });

    const stat = await fs.stat(finalOutputPath);
    if (stat.size === 0) {
      throw new Error("FFmpeg produced an empty frame output.");
    }

    input.onProgress?.(100, "Frame extraction complete.");
    return {
      outputPath: finalOutputPath,
      mimeType: meta.mimeType,
      extension: ext,
      format: input.options.outputFormat,
      frameCount: 1,
      width: videoStream.width,
      height: videoStream.height,
      warnings,
    };
  }

  // Interval mode -> extract sequential frames and bundle into a STORE-mode ZIP.
  const framesDir = path.join(input.outputDir, `${input.outputBaseName}-frames`);
  await fs.mkdir(framesDir, { recursive: true });
  const pattern = path.join(framesDir, `frame-%03d${ext}`);
  const maxFrames = Math.min(EXTRACT_FRAME_MAX_COUNT, input.options.maxFrames);

  try {
    const args = buildIntervalFramesArgs({
      videoPath: input.videoPath,
      outputPattern: pattern,
      intervalSeconds: input.options.intervalSeconds,
      maxFrames,
      outputFormat: input.options.outputFormat,
      quality: input.options.quality,
    });

    input.onProgress?.(40, `Extracting up to ${maxFrames} frames...`);
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      signal: input.signal,
      timeoutMs: 120_000,
    });

    const files = (await fs.readdir(framesDir))
      .filter((f) => f.endsWith(ext))
      .sort();

    if (files.length === 0) {
      throw new Error("No frames could be extracted from this video at the selected interval.");
    }

    input.onProgress?.(80, `Packaging ${files.length} frames into ZIP...`);
    const entries: Array<{ name: string; data: Buffer }> = [];
    for (const filename of files) {
      const filePath = path.join(framesDir, filename);
      const data = await fs.readFile(filePath);
      if (data.length === 0) {
        throw new Error(`Extracted frame ${filename} was empty; aborting ZIP creation.`);
      }
      entries.push({ name: filename, data });
    }

    const zipBuffer = buildStoreZip(entries);
    const zipPath = path.join(input.outputDir, `${input.outputBaseName}-frames.zip`);
    await fs.writeFile(zipPath, zipBuffer);

    input.onProgress?.(100, `Extracted ${files.length} frames into ZIP.`);
    return {
      outputPath: zipPath,
      mimeType: "application/zip",
      extension: ".zip",
      format: "zip",
      frameCount: files.length,
      width: videoStream.width,
      height: videoStream.height,
      warnings,
    };
  } finally {
    await fs.rm(framesDir, { recursive: true, force: true });
  }
}
