import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { Transform } from "node:stream";
import type { MultipartFile } from "@fastify/multipart";
import {
  getExtension,
  sanitizeFilename,
  validateAudioFilename,
  validateImageFilename,
  validateVideoFilename,
} from "@convertonlinething/shared";

export interface StreamedUpload {
  originalName: string;
  extension: string;
  filePath: string;
  sizeBytes: number;
  mimeType: string;
  headerBytes: Buffer;
}

/**
 * Verifies magic-byte signatures for MP3 and common image formats so MIME spoofing
 * and mismatched extensions are rejected before invoking native decoders.
 */
const ACCEPTED_ANY_AUDIO_EXTS = [
  ".mp3",
  ".wav",
  ".flac",
  ".m4a",
  ".m4r",
  ".aiff",
  ".aif",
  ".ogg",
  ".opus",
  ".amr",
  ".wma",
];

export function verifyFileSignature(
  header: Buffer,
  kind: "audio" | "any-audio" | "image" | "video",
): { valid: boolean; error?: string } {
  if (header.length < 4) {
    return { valid: false, error: "File is too small to be a valid media file." };
  }

  if (kind === "any-audio") {
    const hex = header.subarray(0, 16).toString("hex").toLowerCase();
    const ascii0_4 = header.subarray(0, 4).toString("ascii");
    const ascii4_8 = header.subarray(4, 8).toString("ascii");
    const ascii8_12 = header.subarray(8, 12).toString("ascii");
    const ascii0_5 = header.subarray(0, 5).toString("ascii");

    const isId3 = header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33; // "ID3"
    const isMpegSync = header[0] === 0xff && (header[1] & 0xe0) === 0xe0; // MP3/AAC ADTS
    const isWav = ascii0_4 === "RIFF" && ascii8_12 === "WAVE";
    const isFlac = ascii0_4 === "fLaC";
    const isOgg = ascii0_4 === "OggS"; // OGG Vorbis / Opus
    const isIsoBmff = ascii4_8 === "ftyp"; // M4A / M4R / ALAC
    const isAiff = ascii0_4 === "FORM" && (ascii8_12 === "AIFF" || ascii8_12 === "AIFC");
    const isAmr = ascii0_5 === "#!AMR";
    const isAsf = hex.startsWith("3026b2758e66cf11"); // WMA / ASF

    if (
      !isId3 &&
      !isMpegSync &&
      !isWav &&
      !isFlac &&
      !isOgg &&
      !isIsoBmff &&
      !isAiff &&
      !isAmr &&
      !isAsf
    ) {
      return {
        valid: false,
        error: "File signature does not match a supported audio format.",
      };
    }
    return { valid: true };
  }

  if (kind === "video") {
    const hex = header.subarray(0, 16).toString("hex").toLowerCase();
    const isIsoBmff = header.subarray(4, 8).toString("ascii") === "ftyp"; // MP4, MOV, 3GP
    const isEbml = hex.startsWith("1a45dfa3"); // MKV, WebM
    const isAvi =
      header.subarray(0, 4).toString("ascii") === "RIFF" &&
      header.subarray(8, 12).toString("ascii") === "AVI ";
    const isFlv = header.subarray(0, 3).toString("ascii") === "FLV";
    const isAsf = hex.startsWith("3026b2758e66cf11"); // WMV/ASF
    if (!isIsoBmff && !isEbml && !isAvi && !isFlv && !isAsf) {
      return {
        valid: false,
        error: "File signature does not match a supported video container.",
      };
    }
    return { valid: true };
  }

  if (kind === "audio") {
    const isId3 = header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33; // "ID3"
    const isMpegSync = header[0] === 0xff && (header[1] & 0xe0) === 0xe0;
    if (!isId3 && !isMpegSync) {
      return {
        valid: false,
        error: "File signature does not match a valid MP3 audio file.",
      };
    }
    return { valid: true };
  }

  // Known safe magic bytes for standard image formats; RAW/HEIC/PSD also get
  // authoritative decoder inspection via ImageMagick.
  const hex = header.subarray(0, 12).toString("hex").toLowerCase();
  const isJpeg = hex.startsWith("ffd8ff");
  const isPng = hex.startsWith("89504e470d0a1a0a");
  const isGif = hex.startsWith("474946383761") || hex.startsWith("474946383961");
  const isBmp = hex.startsWith("424d");
  const isTiff = hex.startsWith("49492a00") || hex.startsWith("4d4d002a");
  const isWebp = header.subarray(0, 4).toString("ascii") === "RIFF" &&
    header.subarray(8, 12).toString("ascii") === "WEBP";
  const isPsd = header.subarray(0, 4).toString("ascii") === "8BPS";
  const isIsoBmff = header.subarray(4, 8).toString("ascii") === "ftyp"; // HEIC/HEIF/CR3
  const isRaf = header.subarray(0, 8).toString("ascii") === "FUJIFILM";
  const isOrf = hex.startsWith("4949524f") || hex.startsWith("49495253");
  const isRw2 = hex.startsWith("49495500");

  const looksLikeSupportedImage =
    isJpeg ||
    isPng ||
    isGif ||
    isBmp ||
    isTiff ||
    isWebp ||
    isPsd ||
    isIsoBmff ||
    isRaf ||
    isOrf ||
    isRw2;

  if (!looksLikeSupportedImage) {
    return {
      valid: false,
      error: "File signature does not match a supported image format.",
    };
  }
  return { valid: true };
}

export async function saveMultipartStream(
  part: MultipartFile,
  destDir: string,
  kind: "audio" | "any-audio" | "image" | "video",
  maxBytesRemaining: number,
): Promise<StreamedUpload> {
  const originalName = part.filename || `${kind}.bin`;
  const check =
    kind === "audio"
      ? validateAudioFilename(originalName)
      : kind === "any-audio"
        ? ACCEPTED_ANY_AUDIO_EXTS.includes(getExtension(originalName))
          ? { valid: true }
          : { valid: false, error: "Unsupported audio file extension." }
        : kind === "video"
          ? validateVideoFilename(originalName)
          : validateImageFilename(originalName);

  if (!check.valid) {
    part.file.resume();
    throw new Error(check.error ?? "Invalid file type.");
  }

  const ext = getExtension(originalName);
  const safeBase = sanitizeFilename(originalName, kind);
  const filePath = path.join(destDir, `${kind}-${Date.now()}-${safeBase}`);

  let sizeBytes = 0;
  let headerBytes = Buffer.alloc(0);

  const limiter = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      sizeBytes += chunk.length;
      if (sizeBytes > maxBytesRemaining) {
        const limitMiB = Math.round(maxBytesRemaining / (1024 * 1024));
        callback(new Error(`Upload exceeds the ${limitMiB} MiB job size limit.`));
        return;
      }
      if (headerBytes.length < 32) {
        const needed = 32 - headerBytes.length;
        headerBytes = Buffer.concat([headerBytes, chunk.subarray(0, needed)]);
      }
      callback(null, chunk);
    },
  });

  try {
    await pipeline(part.file, limiter, fs.createWriteStream(filePath));
  } catch (err) {
    await fsp.rm(filePath, { force: true });
    throw err;
  }

  if (sizeBytes === 0) {
    await fsp.rm(filePath, { force: true });
    throw new Error(`Uploaded ${kind} file is empty.`);
  }

  const sigCheck = verifyFileSignature(headerBytes, kind);
  if (!sigCheck.valid) {
    await fsp.rm(filePath, { force: true });
    throw new Error(sigCheck.error ?? "Invalid file signature.");
  }

  return {
    originalName,
    extension: ext,
    filePath,
    sizeBytes,
    mimeType: part.mimetype,
    headerBytes,
  };
}
