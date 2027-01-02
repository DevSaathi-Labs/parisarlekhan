import { describe, expect, it } from "vitest";
import {
  compressAudioOptionsSchema,
  resolveCompressBitrateKbps,
} from "../../packages/shared/src/index";
import { buildCompressAudioArgs } from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Compress audio unit tests", () => {
  it("validates options and resolves preset bitrates accurately", () => {
    expect(compressAudioOptionsSchema.safeParse({ preset: "balanced" }).success).toBe(true);
    expect(
      compressAudioOptionsSchema.safeParse({ preset: "custom", customBitrateKbps: 16 }).success,
    ).toBe(false);
    expect(resolveCompressBitrateKbps("smaller", "mp3", 128)).toBe(96);
    expect(resolveCompressBitrateKbps("balanced", "opus", 128)).toBe(96);
    expect(resolveCompressBitrateKbps("high", "mp3", 128)).toBe(192);
    expect(resolveCompressBitrateKbps("custom", "m4a", 160)).toBe(160);
  });

  it("preserves source channels/sample rate by default and applies metadata policy", () => {
    const args = buildCompressAudioArgs({
      inputPath: "/tmp/in.wav",
      outputPath: "/tmp/out.mp3",
      options: {
        preset: "smaller",
        outputFormat: "mp3",
        customBitrateKbps: 128,
        sampleRate: "source",
        channels: "source",
        preserveMetadata: true,
      },
    });
    expect(args).toContain("96k");
    expect(args).toContain("-map_metadata");
    expect(args).toContain("0");
    expect(args).not.toContain("-ac");
    expect(args).not.toContain("-ar");
  });

  it("registers Compress audio at /tools/compress-audio", () => {
    expect(
      searchTools("compress audio", "audio").some(
        (t) => t.id === "audio-compress-audio" && t.route === "/tools/compress-audio",
      ),
    ).toBe(true);
  });
});
