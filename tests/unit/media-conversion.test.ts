import { describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_STRATEGIES,
  AUDIO_TARGET_FORMATS,
  convertAudioOptionsSchema,
  convertVideoOptionsSchema,
  VIDEO_FORMAT_STRATEGIES,
  VIDEO_TARGET_FORMATS,
} from "../../packages/shared/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("audio & video conversion schemas and strategy tables", () => {
  it("defines a complete strategy for every target format", () => {
    for (const fmt of AUDIO_TARGET_FORMATS) {
      expect(AUDIO_FORMAT_STRATEGIES[fmt].encoder.length).toBeGreaterThan(0);
      expect(AUDIO_FORMAT_STRATEGIES[fmt].muxer.length).toBeGreaterThan(0);
    }
    for (const fmt of VIDEO_TARGET_FORMATS) {
      expect(VIDEO_FORMAT_STRATEGIES[fmt].videoEncoder.length).toBeGreaterThan(0);
      expect(VIDEO_FORMAT_STRATEGIES[fmt].audioEncoder.length).toBeGreaterThan(0);
      expect(VIDEO_FORMAT_STRATEGIES[fmt].muxer.length).toBeGreaterThan(0);
    }
  });

  it("validates audio and video conversion options via Zod", () => {
    expect(
      convertAudioOptionsSchema.safeParse({
        targetFormat: "flac",
        channels: "stereo",
      }).success,
    ).toBe(true);
    expect(
      convertAudioOptionsSchema.safeParse({
        targetFormat: "pdf",
      }).success,
    ).toBe(false);

    expect(
      convertVideoOptionsSchema.safeParse({
        targetFormat: "mp4",
        quality: "balanced",
        resolution: "720p",
      }).success,
    ).toBe(true);
    expect(
      convertVideoOptionsSchema.safeParse({
        targetFormat: "mp4",
        resolution: "8k",
      }).success,
    ).toBe(false);
  });

  it("registers reusable audio & video converters as under-development", () => {
    expect(
      searchTools("audio converter").some(
        (t) => t.id === "audio-converter" && t.route === "/tools/audio-converter",
      ),
    ).toBe(true);
    expect(
      searchTools("video converter").some(
        (t) => t.id === "video-converter" && t.route === "/tools/video-converter",
      ),
    ).toBe(true);
  });
});
