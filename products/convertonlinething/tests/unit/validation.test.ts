import { describe, expect, it } from "vitest";
import {
  addImageToMp3OptionsSchema,
  BRAND,
  FIXED_DURATION_SECONDS,
  getAvailableFixedDurations,
  MAX_JOB_SIZE_BYTES,
  sanitizeFilename,
  validateAudioFilename,
  validateCombinedSize,
  validateImageFilename,
} from "../../packages/shared/src/index";
import { parseFfmpegProgressLine } from "../../packages/media-engine/src/ffmpeg/runner";
import { buildVideoFilterChain } from "../../packages/media-engine/src/effects/video-effects";
import { searchTools, TOOLS } from "../../packages/tool-catalog/src/tools";
import { verifyFileSignature } from "../../apps/processor/src/services/upload";

describe("shared brand & validation", () => {
  it("uses exact lowercase canonical brand name", () => {
    expect(BRAND.name).toBe("convertonlinething");
    expect(BRAND.getFooterText(2026)).toBe(
      "© 2026 convertonlinething. A DevSaathi Labs product.",
    );
  });

  it("validates MP3 extensions strictly", () => {
    expect(validateAudioFilename("song.mp3").valid).toBe(true);
    expect(validateAudioFilename("SONG.MP3").valid).toBe(true);
    expect(validateAudioFilename("song.wav").valid).toBe(false);
    expect(validateAudioFilename("noext").valid).toBe(false);
  });

  it("validates standard images and flags RAW candidates", () => {
    expect(validateImageFilename("cover.jpg").valid).toBe(true);
    expect(validateImageFilename("cover.png").valid).toBe(true);
    expect(validateImageFilename("cover.webp").valid).toBe(true);
    expect(validateImageFilename("photo.heic").valid).toBe(true);
    expect(validateImageFilename("design.psd").valid).toBe(true);
    const raw = validateImageFilename("shot.cr2");
    expect(raw.valid).toBe(true);
    expect(raw.isRawCandidate).toBe(true);
    expect(validateImageFilename("script.exe").valid).toBe(false);
  });

  it("enforces combined 200 MiB job size limit", () => {
    expect(validateCombinedSize(1024, 2048).valid).toBe(true);
    expect(validateCombinedSize(0, 100).valid).toBe(false);
    expect(validateCombinedSize(MAX_JOB_SIZE_BYTES, 1).valid).toBe(false);
  });

  it("sanitizes unsafe filenames", () => {
    expect(sanitizeFilename("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFilename("my track (final)!.mp3")).toBe("my-track-final-.mp3");
    expect(sanitizeFilename("   ")).toBe("output");
  });

  it("disables fixed durations longer than available audio", () => {
    const allowed = getAvailableFixedDurations(8.4, FIXED_DURATION_SECONDS);
    expect(allowed).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("validates conversion options via Zod", () => {
    const coverOk = addImageToMp3OptionsSchema.safeParse({
      mode: "embed-cover",
      metadata: { title: "Demo", year: "2026" },
    });
    expect(coverOk.success).toBe(true);

    const videoBadColor = addImageToMp3OptionsSchema.safeParse({
      mode: "music-video",
      video: { backgroundColor: "not-a-color" },
    });
    expect(videoBadColor.success).toBe(false);
  });
});

describe("FFmpeg progress parser", () => {
  it("computes completion percent from out_time_us", () => {
    const evt = parseFfmpegProgressLine("out_time_us=5000000", 10);
    expect(evt?.percent).toBeCloseTo(50, 1);
  });

  it("handles progress=end", () => {
    const evt = parseFfmpegProgressLine("progress=end", 10);
    expect(evt?.percent).toBe(100);
    expect(evt?.progress).toBe("end");
  });
});

describe("magic-byte signature checks", () => {
  it("accepts ID3 MP3 header and rejects spoofed text", () => {
    expect(verifyFileSignature(Buffer.from("ID3\x03\x00\x00"), "audio").valid).toBe(true);
    expect(verifyFileSignature(Buffer.from("not an mp3"), "audio").valid).toBe(false);
  });

  it("accepts PNG and JPEG headers and rejects invalid bytes", () => {
    expect(
      verifyFileSignature(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image")
        .valid,
    ).toBe(true);
    expect(verifyFileSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "image").valid).toBe(true);
    expect(verifyFileSignature(Buffer.from("<html>"), "image").valid).toBe(false);
  });
});

describe("video filter chain & image positioning", () => {
  it("applies aspect-preserving scale and configurable pad coordinates", () => {
    const chain = buildVideoFilterChain({
      width: 1080,
      height: 1920,
      fps: 30,
      durationSeconds: 5,
      backgroundColor: "#0042FF",
      imagePosition: "top",
      effect: {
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
      },
    });
    expect(chain).toContain("force_original_aspect_ratio=decrease");
    expect(chain).toContain("pad=1080:1920:(ow-iw)/2:0:color=0x0042FF");
    expect(chain).toContain("format=yuv420p");
  });
});

describe("tool catalog search & ParisarLekhan product boundary", () => {
  it("finds active Add Image to MP3 and Video to Audio tools", () => {
    const hits = searchTools("mp3");
    expect(hits.some((t) => t.id === "add-image-to-mp3" && t.status === "available")).toBe(true);
    const v2a = searchTools("video to audio");
    expect(
      v2a.some((t) => t.route === "/tools/video-to-audio" && t.status === "available"),
    ).toBe(true);
  });

  it("has zero duplicate tool IDs", () => {
    const ids = TOOLS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("excludes all ParisarLekhan PDF, document, ebook, and unit workflows", () => {
    expect(searchTools("merge pdf")).toHaveLength(0);
    expect(searchTools("compress pdf")).toHaveLength(0);
    expect(searchTools("word to pdf")).toHaveLength(0);
    expect(searchTools("pdf to jpg")).toHaveLength(0);
    expect(searchTools("pdf editor")).toHaveLength(0);
    expect(TOOLS.some((t) => t.outputFormats.includes("PDF") || t.inputFormats.includes("PDF"))).toBe(
      false,
    );
    expect(TOOLS.every((t) => ["audio", "video", "image"].includes(t.category))).toBe(true);
  });

  it("retains distinct media tools sharing verbs with PDF operations", () => {
    expect(searchTools("merge audio").some((t) => t.id === "audio-merge-audio")).toBe(true);
    expect(searchTools("merge video").some((t) => t.id === "video-merge-video")).toBe(true);
    expect(searchTools("split audio").some((t) => t.id === "audio-cut-audio")).toBe(true);
    expect(searchTools("compress audio").some((t) => t.id === "audio-compress-audio")).toBe(true);
    expect(searchTools("compress video").some((t) => t.id === "video-compress-video")).toBe(true);
    expect(searchTools("rotate image").some((t) => t.id === "image-rotate-image")).toBe(true);
    expect(searchTools("resize image").some((t) => t.id === "image-resize-image")).toBe(true);
    expect(searchTools("crop image").some((t) => t.id === "image-cut-image")).toBe(true);
  });
});
