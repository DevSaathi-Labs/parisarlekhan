import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_STRATEGIES,
  VIDEO_FORMAT_STRATEGIES,
} from "../../packages/shared/src/index";
import {
  checkBinaryAvailable,
  convertAudio,
  convertVideo,
  detectMediaConversionCapabilities,
  probeMedia,
  runBinary,
} from "../../packages/media-engine/src/index";

describe("media conversion integration (capability-gated synthetic fixtures)", () => {
  let tmpDir = "";
  let srcWav = "";
  let srcMp4 = "";
  let hasBinaries = false;

  beforeAll(async () => {
    const [ff, fp] = await Promise.all([
      checkBinaryAvailable(process.env.FFMPEG_PATH ?? "ffmpeg", "-version"),
      checkBinaryAvailable(process.env.FFPROBE_PATH ?? "ffprobe", "-version"),
    ]);
    hasBinaries = ff && fp;
    if (!hasBinaries) return;

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cot-conv-test-"));
    srcWav = path.join(tmpDir, "source.wav");
    srcMp4 = path.join(tmpDir, "source.mp4");

    await runBinary(process.env.FFMPEG_PATH ?? "ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=2",
      srcWav,
    ]);

    await runBinary(process.env.FFMPEG_PATH ?? "ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x0042FF:s=640x360:d=2",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=2",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-shortest",
      srcMp4,
    ]);
  });

  afterAll(async () => {
    if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("converts audio into verified representative formats", async () => {
    if (!hasBinaries) return;
    const cap = await detectMediaConversionCapabilities();
    const targets = cap.audioConvertFormats.filter((f) =>
      ["mp3", "flac", "m4a", "ogg"].includes(f),
    );
    expect(targets.length).toBeGreaterThan(0);

    for (const fmt of targets) {
      const strat = AUDIO_FORMAT_STRATEGIES[fmt];
      const outPath = path.join(tmpDir, `audio-${fmt}${strat.extension}`);
      const res = await convertAudio({
        inputPath: srcWav,
        outputPath: outPath,
        options: {
          targetFormat: fmt,
          bitrate: "128k",
          channels: "preserve",
        },
      });
      expect(res.format).toBe(fmt);
      const probe = await probeMedia(outPath);
      expect(probe.streams?.some((s) => s.codec_type === "audio")).toBe(true);
    }
  });

  it("converts video into verified representative formats without upscaling", async () => {
    if (!hasBinaries) return;
    const cap = await detectMediaConversionCapabilities();
    const targets = cap.videoConvertFormats.filter((f) =>
      ["mp4", "mkv", "mov"].includes(f),
    );
    expect(targets.length).toBeGreaterThan(0);

    for (const fmt of targets) {
      const strat = VIDEO_FORMAT_STRATEGIES[fmt];
      const outPath = path.join(tmpDir, `video-${fmt}${strat.extension}`);
      const res = await convertVideo({
        inputPath: srcMp4,
        outputPath: outPath,
        options: {
          targetFormat: fmt,
          quality: "balanced",
          resolution: "1080p", // larger than 360p source → must not upscale
          preserveSubtitles: false,
        },
      });
      expect(res.height).toBe(360);
      expect(res.warnings.some((w) => /no upscaling/i.test(w))).toBe(true);
      const probe = await probeMedia(outPath);
      expect(probe.streams?.some((s) => s.codec_type === "video")).toBe(true);
    }
  });
});
