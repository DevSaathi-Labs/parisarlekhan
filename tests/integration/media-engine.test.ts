import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  checkBinaryAvailable,
  createMusicVideo,
  embedCoverArt,
  probeMedia,
  readAudioMetadata,
  runBinary,
} from "../../packages/media-engine/src/index";
import type { EffectSettings } from "../../packages/shared/src/index";

const baseEffect: EffectSettings = {
  type: "none",
  zoomDirection: "in",
  zoomOrigin: "center",
  zoomLevel: 1.2,
  panDirection: "left",
  rotateAngle: 45,
  blurDirection: "blur-to-clear",
  pixelateDirection: "pixelate-to-clear",
  fadeDirection: "in",
  durationSeconds: 1,
};

describe("media-engine integration (synthetic fixtures)", () => {
  let tmpDir = "";
  let mp3Path = "";
  let jpgPath = "";
  let hasBinaries = false;

  beforeAll(async () => {
    const [ff, fp, mg] = await Promise.all([
      checkBinaryAvailable(process.env.FFMPEG_PATH ?? "ffmpeg", "-version"),
      checkBinaryAvailable(process.env.FFPROBE_PATH ?? "ffprobe", "-version"),
      checkBinaryAvailable(process.env.MAGICK_PATH ?? "magick", "-version"),
    ]);
    hasBinaries = ff && fp && mg;
    if (!hasBinaries) return;

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "convertonlinething-test-"));
    mp3Path = path.join(tmpDir, "sine.mp3");
    jpgPath = path.join(tmpDir, "cover.jpg");

    // Generate synthetic 3-second sine wave MP3
    await runBinary(process.env.FFMPEG_PATH ?? "ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=3",
      "-c:a",
      "libmp3lame",
      "-b:a",
      "128k",
      mp3Path,
    ]);

    // Generate synthetic JPEG image
    await runBinary(process.env.MAGICK_PATH ?? "magick", [
      "-size",
      "640x480",
      "xc:#0042FF",
      jpgPath,
    ]);
  });

  afterAll(async () => {
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it("Mode 1: embeds ID3v2.3 APIC cover art and edited metadata", async () => {
    if (!hasBinaries) return;
    const outputPath = path.join(tmpDir, "with-cover.mp3");

    const res = await embedCoverArt({
      audioPath: mp3Path,
      imagePath: jpgPath,
      outputPath,
      workDir: tmpDir,
      metadata: {
        title: "Synthetic Song",
        artist: "DevSaathi Labs",
        album: "Test Album",
        year: "2026",
        genre: "Electronic",
        track: "1",
      },
    });

    expect(res.hasCoverArt).toBe(true);
    const meta = await readAudioMetadata(outputPath);
    expect(meta.hasCoverArt).toBe(true);
    expect(meta.metadata.title).toBe("Synthetic Song");
    expect(meta.metadata.artist).toBe("DevSaathi Labs");
  });

  it("Mode 2: renders playable 1:1 MP4 trimmed to 2 seconds", async () => {
    if (!hasBinaries) return;
    const outputPath = path.join(tmpDir, "music-video.mp4");

    const res = await createMusicVideo({
      audioPath: mp3Path,
      imagePath: jpgPath,
      outputPath,
      workDir: tmpDir,
      video: {
        preset: "1:1",
        imagePosition: "center",
        durationMode: "fixed",
        fixedDurationSeconds: 2,
        backgroundColor: "#000000",
        effect: baseEffect,
      },
    });

    expect(res.width).toBe(1080);
    expect(res.height).toBe(1080);

    const probe = await probeMedia(outputPath);
    const videoStream = probe.streams?.find((s) => s.codec_type === "video");
    const audioStream = probe.streams?.find((s) => s.codec_type === "audio");
    expect(videoStream?.codec_name).toBe("h264");
    expect(audioStream?.codec_name).toBe("aac");
    expect(Number(probe.format?.duration)).toBeCloseTo(2, 0);
  });

  it.each<EffectSettings["type"]>(["zoom", "pan", "rotate", "blur", "pixelate", "fade"])(
    "renders valid MP4 with %s effect",
    async (effectType) => {
      if (!hasBinaries) return;
      const outputPath = path.join(tmpDir, `effect-${effectType}.mp4`);
      const res = await createMusicVideo({
        audioPath: mp3Path,
        imagePath: jpgPath,
        outputPath,
        workDir: tmpDir,
        video: {
          preset: "16:9",
          imagePosition: "center",
          durationMode: "fixed",
          fixedDurationSeconds: 1,
          backgroundColor: "#111111",
          effect: { ...baseEffect, type: effectType },
        },
      });
      expect(res.width).toBe(1920);
      expect(res.height).toBe(1080);
    },
  );
});
