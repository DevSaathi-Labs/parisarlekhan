import path from "node:path";
import type { Mp3MetadataInput } from "@convertonlinething/shared";
import { runFfmpeg } from "../ffmpeg/runner";
import { normalizeImage } from "../imagemagick/image";
import { readAudioMetadata } from "../metadata/audio-metadata";

export interface EmbedCoverArtInput {
  audioPath: string;
  imagePath: string;
  outputPath: string;
  workDir: string;
  metadata?: Mp3MetadataInput;
  backgroundColor?: string;
  ffmpegPath?: string;
  ffprobePath?: string;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}

export interface EmbedCoverArtResult {
  outputPath: string;
  durationSeconds: number;
  hasCoverArt: boolean;
  metadata: Mp3MetadataInput;
  format: string;
}

export async function embedCoverArt(
  input: EmbedCoverArtInput,
): Promise<EmbedCoverArtResult> {
  input.onProgress?.(10, "Inspecting source MP3 metadata...");
  const sourceInfo = await readAudioMetadata(input.audioPath, {
    ffprobePath: input.ffprobePath,
  });

  input.onProgress?.(25, "Normalizing cover artwork...");
  const normalizedCoverPath = path.join(input.workDir, "normalized-cover.jpg");
  await normalizeImage(input.imagePath, normalizedCoverPath, {
    magickPath: input.magickPath,
    backgroundColor: input.backgroundColor ?? "#000000",
    maxDimension: 2000,
    quality: 92,
    signal: input.signal,
  });

  const merged: Mp3MetadataInput = {
    title: input.metadata?.title ?? sourceInfo.metadata.title,
    artist: input.metadata?.artist ?? sourceInfo.metadata.artist,
    album: input.metadata?.album ?? sourceInfo.metadata.album,
    year: input.metadata?.year ?? sourceInfo.metadata.year,
    genre: input.metadata?.genre ?? sourceInfo.metadata.genre,
    track: input.metadata?.track ?? sourceInfo.metadata.track,
  };

  const metadataArgs: string[] = [];
  if (merged.title !== undefined && merged.title !== "") {
    metadataArgs.push("-metadata", `title=${merged.title}`);
  }
  if (merged.artist !== undefined && merged.artist !== "") {
    metadataArgs.push("-metadata", `artist=${merged.artist}`);
  }
  if (merged.album !== undefined && merged.album !== "") {
    metadataArgs.push("-metadata", `album=${merged.album}`);
  }
  if (merged.year !== undefined && merged.year !== "") {
    metadataArgs.push("-metadata", `date=${merged.year}`);
  }
  if (merged.genre !== undefined && merged.genre !== "") {
    metadataArgs.push("-metadata", `genre=${merged.genre}`);
  }
  if (merged.track !== undefined && merged.track !== "") {
    metadataArgs.push("-metadata", `track=${merged.track}`);
  }

  // Embed cover art strictly in ID3v2.3 APIC frame while also writing ID3v1 legacy text tags.
  // Audio stream is copied without re-encoding.
  const args = [
    "-y",
    "-i",
    input.audioPath,
    "-i",
    normalizedCoverPath,
    "-map",
    "0:a:0",
    "-map",
    "1:v:0",
    "-c:a",
    "copy",
    "-c:v",
    "copy",
    "-id3v2_version",
    "3",
    "-write_id3v1",
    "1",
    "-disposition:v:0",
    "attached_pic",
    "-metadata:s:v:0",
    "title=Album cover",
    "-metadata:s:v:0",
    "comment=Cover (front)",
    ...metadataArgs,
    input.outputPath,
  ];

  input.onProgress?.(50, "Embedding cover art into MP3...");
  await runFfmpeg(args, {
    ffmpegPath: input.ffmpegPath,
    targetDurationSeconds: sourceInfo.durationSeconds,
    signal: input.signal,
    onProgress: (pct) => {
      const mapped = 50 + Math.round(pct * 0.4);
      input.onProgress?.(Math.min(90, mapped), "Embedding cover art into MP3...");
    },
  });

  input.onProgress?.(94, "Verifying embedded artwork and tags...");
  const verified = await readAudioMetadata(input.outputPath, {
    ffprobePath: input.ffprobePath,
  });

  if (!verified.hasCoverArt) {
    throw new Error("Output MP3 verification failed: embedded cover artwork was not detected.");
  }

  input.onProgress?.(100, "Cover art embedded successfully.");
  return {
    outputPath: input.outputPath,
    durationSeconds: verified.durationSeconds,
    hasCoverArt: verified.hasCoverArt,
    metadata: verified.metadata,
    format: verified.format,
  };
}
