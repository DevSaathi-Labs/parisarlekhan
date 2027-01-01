import { describe, expect, it } from "vitest";
import {
  validateTrimRange,
  validateVideoFilename,
  videoToAudioOptionsSchema,
} from "../../packages/shared/src/index";
import { verifyFileSignature } from "../../apps/processor/src/services/upload";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Video to Audio validation", () => {
  it("accepts supported video containers and rejects unsupported extensions", () => {
    for (const name of [
      "clip.mp4",
      "clip.mov",
      "clip.mkv",
      "clip.webm",
      "clip.avi",
      "clip.wmv",
      "clip.flv",
      "clip.3gp",
    ]) {
      expect(validateVideoFilename(name).valid).toBe(true);
    }
    expect(validateVideoFilename("doc.pdf").valid).toBe(false);
    expect(validateVideoFilename("song.mp3").valid).toBe(false);
  });

  it("validates trim ranges against duration", () => {
    expect(validateTrimRange(10, 1, 5).valid).toBe(true);
    expect(validateTrimRange(10, -1, 5).valid).toBe(false);
    expect(validateTrimRange(10, 5, 5).valid).toBe(false);
    expect(validateTrimRange(10, 6, 4).valid).toBe(false);
    expect(validateTrimRange(10, 0, 12).valid).toBe(false);
  });

  it("validates videoToAudioOptionsSchema via Zod", () => {
    const ok = videoToAudioOptionsSchema.safeParse({
      outputFormat: "flac",
      channels: "mono",
      trimStartSeconds: 1,
      trimEndSeconds: 3,
    });
    expect(ok.success).toBe(true);

    const badTrim = videoToAudioOptionsSchema.safeParse({
      outputFormat: "mp3",
      trimStartSeconds: 5,
      trimEndSeconds: 2,
    });
    expect(badTrim.success).toBe(false);
  });

  it("checks video container magic bytes", () => {
    const mp4 = Buffer.from([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32,
    ]);
    expect(verifyFileSignature(mp4, "video").valid).toBe(true);

    const ebml = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]);
    expect(verifyFileSignature(ebml, "video").valid).toBe(true);

    expect(verifyFileSignature(Buffer.from("plain text"), "video").valid).toBe(false);
  });

  it("discovers Video to Audio as available in the registry", () => {
    const found = searchTools("video to audio");
    expect(
      found.some(
        (t) =>
          t.id === "audio-extract-audio-from-video" &&
          t.route === "/tools/video-to-audio" &&
          t.status === "available",
      ),
    ).toBe(true);
  });
});
