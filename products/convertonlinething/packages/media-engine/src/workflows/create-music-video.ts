import path from "node:path";
import { VIDEO_PRESETS, type Mp3MetadataInput, type VideoSettings } from "@convertonlinething/shared";
import { buildVideoFilterChain } from "../effects/video-effects";
import { runFfmpeg } from "../ffmpeg/runner";
import { normalizeImage } from "../imagemagick/image";
import { readAudioMetadata } from "../metadata/audio-metadata";
import { probeMedia } from "../ffprobe/probe";

export interface CreateMusicVideoInput {
  audioPath: string;
  imagePath: string;
  outputPath: string;
  workDir: string;
  video: VideoSettings;
  metadata?: Mp3MetadataInput;
  fps?: number;
  ffmpegPath?: string;
  ffprobePath?: string;
  magickPath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}

export interface CreateMusicVideoResult {
  outputPath: string;
  durationSeconds: number;
  width: number;
  height: number;
}

export async function createMusicVideo(
  input: CreateMusicVideoInput,
): Promise<CreateMusicVideoResult> {
  const fps = input.fps ?? 30;
  const preset = VIDEO_PRESETS[input.video.preset];

  input.onProgress?.(8, "Inspecting source MP3...");
  const sourceAudio = await readAudioMetadata(input.audioPath, {
    ffprobePath: input.ffprobePath,
  });

  let targetDuration = sourceAudio.durationSeconds;
  if (input.video.durationMode === "fixed" && input.video.fixedDurationSeconds !== undefined) {
    if (input.video.fixedDurationSeconds > sourceAudio.durationSeconds + 0.01) {
      throw new Error(
        `Selected duration (${input.video.fixedDurationSeconds}s) exceeds the audio length (${Math.floor(sourceAudio.durationSeconds)}s).`,
      );
    }
    targetDuration = input.video.fixedDurationSeconds;
  }

  input.onProgress?.(20, "Normalizing image...");
  const normalizedImagePath = path.join(input.workDir, "normalized-frame.png");
  await normalizeImage(input.imagePath, normalizedImagePath, {
    magickPath: input.magickPath,
    backgroundColor: input.video.backgroundColor,
    maxDimension: 2400,
    quality: 95,
    signal: input.signal,
  });

  const filterChain = buildVideoFilterChain({
    width: preset.width,
    height: preset.height,
    fps,
    durationSeconds: targetDuration,
    backgroundColor: input.video.backgroundColor,
    imagePosition: input.video.imagePosition,
    effect: input.video.effect,
  });

  const metadataArgs: string[] = [];
  if (input.metadata?.title) metadataArgs.push("-metadata", `title=${input.metadata.title}`);
  if (input.metadata?.artist) metadataArgs.push("-metadata", `artist=${input.metadata.artist}`);
  if (input.metadata?.album) metadataArgs.push("-metadata", `album=${input.metadata.album}`);

  const args = [
    "-y",
    "-loop",
    "1",
    "-framerate",
    String(fps),
    "-i",
    normalizedImagePath,
    "-i",
    input.audioPath,
    "-t",
    targetDuration.toFixed(3),
    "-vf",
    filterChain,
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    "20",
    "-tune",
    "stillimage",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    "-shortest",
    ...metadataArgs,
    input.outputPath,
  ];

  input.onProgress?.(30, "Rendering MP4 music video...");
  await runFfmpeg(args, {
    ffmpegPath: input.ffmpegPath,
    targetDurationSeconds: targetDuration,
    signal: input.signal,
    timeoutMs: 10 * 60 * 1000,
    onProgress: (pct) => {
      const mapped = 30 + Math.round(pct * 0.62);
      input.onProgress?.(Math.min(92, mapped), `Rendering MP4 music video... ${Math.round(pct)}%`);
    },
  });

  input.onProgress?.(95, "Verifying output MP4...");
  const verified = await probeMedia(input.outputPath, {
    ffprobePath: input.ffprobePath,
  });
  const hasVideo = Boolean(verified.streams?.some((s) => s.codec_type === "video"));
  const hasAudio = Boolean(verified.streams?.some((s) => s.codec_type === "audio"));

  if (!hasVideo || !hasAudio) {
    throw new Error("Output MP4 verification failed: missing video or audio stream.");
  }

  const outDuration = Number(verified.format?.duration ?? targetDuration);
  input.onProgress?.(100, "Music video rendered successfully.");

  return {
    outputPath: input.outputPath,
    durationSeconds: Number.isFinite(outDuration) && outDuration > 0 ? outDuration : targetDuration,
    width: preset.width,
    height: preset.height,
  };
}
