import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  checkBinaryAvailable,
  detectVideoToAudioCapabilities,
  extractAudioFromVideo,
  inspectVideoForAudio,
  probeMedia,
  runBinary,
} from "../../packages/media-engine/src/index";

describe("Video to Audio integration (synthetic fixtures)", () => {
  let tmpDir = "";
  let mp4WithAudio = "";
  let mp4NoAudio = "";
  let hasBinaries = false;

  beforeAll(async () => {
    const [ff, fp] = await Promise.all([
      checkBinaryAvailable(process.env.FFMPEG_PATH ?? "ffmpeg", "-version"),
      checkBinaryAvailable(process.env.FFPROBE_PATH ?? "ffprobe", "-version"),
    ]);
    hasBinaries = ff && fp;
    if (!hasBinaries) return;

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cot-v2a-test-"));
    mp4WithAudio = path.join(tmpDir, "with-audio.mp4");
    mp4NoAudio = path.join(tmpDir, "no-audio.mp4");

    // 4-second synthetic MP4 with video + 440Hz audio
    await runBinary(process.env.FFMPEG_PATH ?? "ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x0042FF:s=320x240:d=4",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=4",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-shortest",
      mp4WithAudio,
    ]);

    // 2-second silent video without any audio stream
    await runBinary(process.env.FFMPEG_PATH ?? "ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x000000:s=320x240:d=2",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      mp4NoAudio,
    ]);
  });

  afterAll(async () => {
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it("inspects video streams and rejects videos without audio", async () => {
    if (!hasBinaries) return;
    const withA = await inspectVideoForAudio(mp4WithAudio);
    expect(withA.audioStreams.length).toBeGreaterThanOrEqual(1);

    const noA = await inspectVideoForAudio(mp4NoAudio);
    expect(noA.audioStreams).toHaveLength(0);

    await expect(
      extractAudioFromVideo({
        videoPath: mp4NoAudio,
        outputPath: path.join(tmpDir, "should-fail.mp3"),
        options: {
          outputFormat: "mp3",
          bitrate: "192k",
          channels: "preserve",
          audioStreamIndex: 0,
        },
      }),
    ).rejects.toThrow(/usable audio stream/i);
  });

  it("extracts trimmed audio across detected FFmpeg capabilities", async () => {
    if (!hasBinaries) return;
    const cap = await detectVideoToAudioCapabilities();
    expect(cap.videoToAudioFormats.length).toBeGreaterThan(0);

    for (const fmt of cap.videoToAudioFormats) {
      const outputPath = path.join(tmpDir, `out-${fmt}.${fmt}`);
      const res = await extractAudioFromVideo({
        videoPath: mp4WithAudio,
        outputPath,
        options: {
          outputFormat: fmt,
          bitrate: "128k",
          channels: "mono",
          audioStreamIndex: 0,
          trimStartSeconds: 1,
          trimEndSeconds: 3,
        },
      });

      expect(res.format).toBe(fmt);
      const probe = await probeMedia(outputPath);
      expect(probe.streams?.some((s) => s.codec_type === "audio")).toBe(true);
      expect(probe.streams?.some((s) => s.codec_type === "video")).toBe(false);
      expect(Number(probe.format?.duration)).toBeCloseTo(2, 0);
    }
  });
});
