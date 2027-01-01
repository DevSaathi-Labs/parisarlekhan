import fs from "node:fs/promises";
import path from "node:path";
import type { VideoEditOptions } from "@convertonlinething/shared";
import { runFfmpeg } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { buildAtempoChain } from "./change-audio-speed";

function escapeDrawtext(input: string): string {
  return input
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, " ");
}

function overlayCoords(position: VideoEditOptions["position"], pad = 24): string {
  switch (position) {
    case "top-left":
      return `${pad}:${pad}`;
    case "top-right":
      return `W-w-${pad}:${pad}`;
    case "bottom-left":
      return `${pad}:H-h-${pad}`;
    case "center":
      return `(W-w)/2:(H-h)/2`;
    case "bottom-right":
    default:
      return `W-w-${pad}:H-h-${pad}`;
  }
}

function drawtextCoords(position: VideoEditOptions["position"], pad = 28): string {
  switch (position) {
    case "top-left":
      return `x=${pad}:y=${pad}`;
    case "top-right":
      return `x=w-tw-${pad}:y=${pad}`;
    case "bottom-left":
      return `x=${pad}:y=h-th-${pad}`;
    case "center":
      return `x=(w-tw)/2:y=(h-th)/2`;
    case "bottom-right":
    default:
      return `x=w-tw-${pad}:y=h-th-${pad}`;
  }
}

export function buildVideoEditArgs(input: {
  videoPaths: string[];
  audioPath?: string;
  imagePath?: string;
  outputPath: string;
  options: VideoEditOptions;
  hasAudio: boolean;
  firstDurationSeconds?: number;
}): string[] {
  const { options, videoPaths, hasAudio } = input;
  const primary = videoPaths[0];
  const args: string[] = ["-y"];
  const commonMp4 = ["-c:v", "libx264", "-preset", "medium", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];

  switch (options.operation) {
    case "blur-video": {
      const r = Math.max(1, Math.min(30, Math.round(options.blurStrength)));
      return [...args, "-i", primary, "-vf", `boxblur=${r}:2`, ...commonMp4, ...(hasAudio ? ["-c:a", "copy"] : ["-an"]), input.outputPath];
    }

    case "brighten-video": {
      return [
        ...args,
        "-i",
        primary,
        "-vf",
        `eq=brightness=${options.brightness.toFixed(2)}:contrast=${options.contrast.toFixed(2)}`,
        ...commonMp4,
        ...(hasAudio ? ["-c:a", "copy"] : ["-an"]),
        input.outputPath,
      ];
    }

    case "change-speed": {
      const pts = (1 / options.speed).toFixed(4);
      const aArgs = hasAudio ? ["-af", buildAtempoChain(options.speed), "-c:a", "aac", "-b:a", "192k"] : ["-an"];
      return [...args, "-i", primary, "-vf", `setpts=${pts}*PTS`, ...commonMp4, ...aArgs, input.outputPath];
    }

    case "compress-video": {
      const vf = options.maxHeight ? ["-vf", `scale=-2:'min(${options.maxHeight},ih)'`] : [];
      return [
        ...args,
        "-i",
        primary,
        ...vf,
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        String(options.crf),
        "-pix_fmt",
        "yuv420p",
        ...(hasAudio ? ["-c:a", "aac", "-b:a", "128k"] : ["-an"]),
        "-movflags",
        "+faststart",
        input.outputPath,
      ];
    }

    case "cut-video": {
      if (options.endSeconds !== undefined && options.endSeconds <= options.startSeconds) {
        throw new Error("End time must be greater than start time.");
      }
      const trimArgs = ["-ss", options.startSeconds.toFixed(3)];
      if (options.endSeconds !== undefined) trimArgs.push("-to", options.endSeconds.toFixed(3));
      if (options.fastCopy) {
        return [...args, ...trimArgs, "-i", primary, "-c", "copy", "-movflags", "+faststart", input.outputPath];
      }
      return [...args, ...trimArgs, "-i", primary, ...commonMp4, ...(hasAudio ? ["-c:a", "aac", "-b:a", "192k"] : ["-an"]), input.outputPath];
    }

    case "resize-video": {
      const w = options.width ? Math.round(options.width / 2) * 2 : -2;
      const h = options.height ? Math.round(options.height / 2) * 2 : -2;
      const vf =
        w > 0 && h > 0
          ? options.fitMode === "cover"
            ? `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`
            : `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:black`
          : `scale=${w}:${h}`;
      return [...args, "-i", primary, "-vf", vf, ...commonMp4, ...(hasAudio ? ["-c:a", "copy"] : ["-an"]), input.outputPath];
    }

    case "rotate-video": {
      const map: Record<VideoEditOptions["rotateMode"], string> = {
        "90-cw": "transpose=1",
        "90-ccw": "transpose=2",
        "180": "transpose=2,transpose=2",
        hflip: "hflip",
        vflip: "vflip",
      };
      return [...args, "-i", primary, "-vf", map[options.rotateMode], ...commonMp4, ...(hasAudio ? ["-c:a", "copy"] : ["-an"]), input.outputPath];
    }

    case "stabilize-video": {
      return [...args, "-i", primary, "-vf", "deshake", ...commonMp4, ...(hasAudio ? ["-c:a", "copy"] : ["-an"]), input.outputPath];
    }

    case "increase-volume": {
      if (!hasAudio) throw new Error("This video does not contain an audio stream.");
      const af = options.normalizeLoudness
        ? "loudnorm=I=-14:TP=-1.5:LRA=11"
        : `volume=${options.gainDb.toFixed(2)}dB,alimiter=limit=0.891:level=disabled`;
      return [...args, "-i", primary, "-c:v", "copy", "-af", af, "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", input.outputPath];
    }

    case "sync-av": {
      if (!hasAudio) throw new Error("This video does not contain an audio stream.");
      return [
        ...args,
        "-i",
        primary,
        "-itsoffset",
        options.audioOffsetSeconds.toFixed(3),
        "-i",
        primary,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c",
        "copy",
        "-movflags",
        "+faststart",
        input.outputPath,
      ];
    }

    case "repair-mp4": {
      if (options.allowReencode) {
        return [...args, "-err_detect", "ignore_err", "-i", primary, ...commonMp4, ...(hasAudio ? ["-c:a", "aac", "-b:a", "192k"] : ["-an"]), input.outputPath];
      }
      return [...args, "-i", primary, "-c", "copy", "-movflags", "+faststart", input.outputPath];
    }

    case "add-background": {
      const dims = options.aspectRatio === "9:16" ? { w: 1080, h: 1920 } : options.aspectRatio === "1:1" ? { w: 1080, h: 1080 } : { w: 1920, h: 1080 };
      const bg = options.backgroundColor.replace("#", "0x");
      const vf = `scale=${dims.w}:${dims.h}:force_original_aspect_ratio=decrease,pad=${dims.w}:${dims.h}:(ow-iw)/2:(oh-ih)/2:color=${bg}`;
      return [...args, "-i", primary, "-vf", vf, ...commonMp4, ...(hasAudio ? ["-c:a", "copy"] : ["-an"]), input.outputPath];
    }

    case "add-text":
    case "add-watermark": {
      const safeText = escapeDrawtext(options.text.trim() || "convertonlinething");
      const color = `${options.textColor.replace("#", "0x")}@${options.opacity.toFixed(2)}`;
      const vf = `drawtext=text='${safeText}':fontsize=${options.fontSize}:fontcolor=${color}:${drawtextCoords(options.position)}`;
      return [...args, "-i", primary, "-vf", vf, ...commonMp4, ...(hasAudio ? ["-c:a", "copy"] : ["-an"]), input.outputPath];
    }

    case "add-audio": {
      if (!input.audioPath) throw new Error("An audio file is required.");
      if (options.audioMixMode === "mix" && hasAudio) {
        return [
          ...args,
          "-i",
          primary,
          "-i",
          input.audioPath,
          "-filter_complex",
          `[1:a:0]volume=${options.audioVolume.toFixed(2)}[add];[0:a:0][add]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.891:level=disabled[a]`,
          "-map",
          "0:v:0",
          "-map",
          "[a]",
          "-c:v",
          "copy",
          "-c:a",
          "aac",
          "-b:a",
          "192k",
          "-movflags",
          "+faststart",
          input.outputPath,
        ];
      }
      return [
        ...args,
        "-i",
        primary,
        "-i",
        input.audioPath,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-shortest",
        "-movflags",
        "+faststart",
        input.outputPath,
      ];
    }

    case "add-image": {
      if (!input.imagePath) throw new Error("An image/logo file is required.");
      const pct = (options.overlayScalePercent / 100).toFixed(2);
      const fc = `[1:v]scale=iw*${pct}:-1[ov];[0:v][ov]overlay=${overlayCoords(options.position)}[v]`;
      return [...args, "-i", primary, "-i", input.imagePath, "-filter_complex", fc, "-map", "[v]", "-map", "0:a?", ...commonMp4, ...(hasAudio ? ["-c:a", "copy"] : ["-an"]), input.outputPath];
    }

    case "merge-video": {
      if (videoPaths.length < 2) throw new Error("Upload at least 2 videos to merge.");
      const fcParts: string[] = [];
      const concatInputs: string[] = [];
      for (let i = 0; i < videoPaths.length; i++) {
        args.push("-i", videoPaths[i]);
        fcParts.push(`[${i}:v:0]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30[v${i}]`);
        concatInputs.push(`[v${i}]`);
      }
      fcParts.push(`${concatInputs.join("")}concat=n=${videoPaths.length}:v=1:a=0[v]`);
      return [...args, "-filter_complex", fcParts.join(";"), "-map", "[v]", ...commonMp4, "-an", input.outputPath];
    }

    case "add-transition": {
      if (videoPaths.length < 2) throw new Error("Upload 2 videos to apply a transition.");
      const dur = options.transitionDuration;
      const offset = Math.max(0.1, (input.firstDurationSeconds ?? 4) - dur);
      args.push("-i", videoPaths[0], "-i", videoPaths[1]);
      const fc = `[0:v:0]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30[v0];[1:v:0]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30[v1];[v0][v1]xfade=transition=fade:duration=${dur.toFixed(2)}:offset=${offset.toFixed(2)}[v]`;
      return [...args, "-filter_complex", fc, "-map", "[v]", ...commonMp4, "-an", input.outputPath];
    }

    case "split-screen": {
      if (videoPaths.length < 2) throw new Error("Upload 2 videos for split screen.");
      args.push("-i", videoPaths[0], "-i", videoPaths[1]);
      const stack = options.splitLayout === "stacked" ? "vstack=inputs=2" : "hstack=inputs=2";
      const fc = `[0:v:0]scale=640:720:force_original_aspect_ratio=increase,crop=640:720,setsar=1[v0];[1:v:0]scale=640:720:force_original_aspect_ratio=increase,crop=640:720,setsar=1[v1];[v0][v1]${stack}[v]`;
      return [...args, "-filter_complex", fc, "-map", "[v]", ...commonMp4, "-an", input.outputPath];
    }
  }
}

export interface VideoEditResult {
  outputPath: string;
  format: "mp4";
  mimeType: string;
  durationSeconds: number;
  width?: number;
  height?: number;
  warnings: string[];
}

export async function runVideoEdit(input: {
  videoPaths: string[];
  audioPath?: string;
  imagePath?: string;
  outputDir: string;
  outputBaseName: string;
  options: VideoEditOptions;
  ffmpegPath?: string;
  ffprobePath?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stageMessage: string) => void;
}): Promise<VideoEditResult> {
  if (input.videoPaths.length === 0) throw new Error("At least one video file is required.");
  const warnings: string[] = [];

  input.onProgress?.(10, "Inspecting video stream...");
  const probe = await probeMedia(input.videoPaths[0], { ffprobePath: input.ffprobePath });
  const streams = probe.streams ?? [];
  const vStream = streams.find((s) => s.codec_type === "video");
  if (!vStream) throw new Error("Uploaded file does not contain a valid video stream.");
  const hasAudio = streams.some((s) => s.codec_type === "audio");
  const durationSeconds = Number(probe.format?.duration ?? 0);

  if (["merge-video", "add-transition", "split-screen"].includes(input.options.operation)) {
    warnings.push("Multi-clip video operations currently output normalized silent H.264 MP4.");
  }

  const tempOutputPath = path.join(input.outputDir, `${input.outputBaseName}.tmp.mp4`);
  const finalOutputPath = path.join(input.outputDir, `${input.outputBaseName}.mp4`);

  const args = buildVideoEditArgs({
    videoPaths: input.videoPaths,
    audioPath: input.audioPath,
    imagePath: input.imagePath,
    outputPath: tempOutputPath,
    options: input.options,
    hasAudio,
    firstDurationSeconds: durationSeconds,
  });

  try {
    input.onProgress?.(30, "Processing video...");
    await runFfmpeg(args, {
      ffmpegPath: input.ffmpegPath,
      targetDurationSeconds: durationSeconds > 0 ? durationSeconds : undefined,
      signal: input.signal,
      timeoutMs: 15 * 60 * 1000,
      onProgress: (pct) => {
        const mapped = 30 + Math.round(pct * 0.62);
        input.onProgress?.(Math.min(92, mapped), `Processing video... ${Math.round(pct)}%`);
      },
    });

    input.onProgress?.(95, "Verifying output video...");
    const verified = await probeMedia(tempOutputPath, { ffprobePath: input.ffprobePath });
    const outVideo = (verified.streams ?? []).find((s) => s.codec_type === "video");
    if (!outVideo) throw new Error("Output video verification failed.");

    await fs.rename(tempOutputPath, finalOutputPath);
    input.onProgress?.(100, "Video ready.");

    return {
      outputPath: finalOutputPath,
      format: "mp4",
      mimeType: "video/mp4",
      durationSeconds: Number(verified.format?.duration ?? durationSeconds),
      width: outVideo.width,
      height: outVideo.height,
      warnings,
    };
  } catch (err) {
    await fs.rm(tempOutputPath, { force: true });
    throw err;
  }
}
