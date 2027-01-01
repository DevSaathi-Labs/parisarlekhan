import { describe, expect, it } from "vitest";
import {
  EXTRACT_FRAME_MAX_COUNT,
  extractFromVideoOptionsSchema,
} from "../../packages/shared/src/index";
import {
  buildIntervalFramesArgs,
  buildSingleFrameArgs,
  buildStoreZip,
} from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Extract from video unit tests", () => {
  it("validates single and interval options with bounded frame cap", () => {
    expect(
      extractFromVideoOptionsSchema.safeParse({
        mode: "single",
        timestampSeconds: 4.5,
        outputFormat: "png",
      }).success,
    ).toBe(true);
    expect(
      extractFromVideoOptionsSchema.safeParse({
        mode: "interval",
        intervalSeconds: 2,
        maxFrames: EXTRACT_FRAME_MAX_COUNT,
        outputFormat: "jpeg",
        quality: 85,
      }).success,
    ).toBe(true);
    expect(
      extractFromVideoOptionsSchema.safeParse({
        mode: "interval",
        maxFrames: EXTRACT_FRAME_MAX_COUNT + 10,
      }).success,
    ).toBe(false);
    expect(
      extractFromVideoOptionsSchema.safeParse({
        outputFormat: "pdf",
      }).success,
    ).toBe(false);
  });

  it("uses accurate two-stage FFmpeg seeking for single frame extraction", () => {
    const args = buildSingleFrameArgs({
      videoPath: "/tmp/input.mp4",
      outputPath: "/tmp/frame.png",
      timestampSeconds: 12.5,
      outputFormat: "png",
      quality: 90,
    });
    expect(args).toContain("10.500"); // coarse input seek (t - 2s)
    expect(args).toContain("2.000"); // accurate output seek
    expect(args).toContain("-frames:v");
    expect(args).toContain("1");
    expect(args).toContain("0:v:0");
    expect(args).toContain("-an");
  });

  it("caps interval extraction with fps filter and -frames:v", () => {
    const args = buildIntervalFramesArgs({
      videoPath: "/tmp/input.mp4",
      outputPattern: "/tmp/frame-%03d.jpg",
      intervalSeconds: 2,
      maxFrames: 999,
      outputFormat: "jpeg",
      quality: 80,
    });
    expect(args).toContain("fps=1/2");
    expect(args).toContain(String(EXTRACT_FRAME_MAX_COUNT));
  });

  it("produces a valid STORE-mode PKZIP buffer with expected signatures", () => {
    const zip = buildStoreZip([
      { name: "frame-001.png", data: Buffer.from("abc") },
      { name: "frame-002.png", data: Buffer.from("defg") },
    ]);
    expect(zip.readUInt32LE(0)).toBe(0x04034b50); // Local file header
    expect(zip.includes(Buffer.from([0x50, 0x4b, 0x01, 0x02]))).toBe(true); // Central dir
    expect(zip.readUInt32LE(zip.length - 22)).toBe(0x06054b50); // EOCD
    expect(zip.readUInt16LE(zip.length - 12)).toBe(2); // Entry count
  });

  it("registers Extract from video at /tools/extract-from-video as under-development", () => {
    expect(
      searchTools("extract from video").some(
        (t) =>
          t.id === "image-extract-from-video" &&
          t.route === "/tools/extract-from-video" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
