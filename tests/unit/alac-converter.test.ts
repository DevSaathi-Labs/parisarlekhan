import { describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_PROFILES,
  getCompatibleTargetFormats,
  isNoOpAudioConversion,
} from "../../packages/shared/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("ALAC Converter unit tests", () => {
  it("models ALAC codec inside an MP4 (.m4a) container", () => {
    const profile = AUDIO_FORMAT_PROFILES.alac;
    expect(profile.container).toBe("mp4");
    expect(profile.codec).toBe("alac");
    expect(profile.extensions).toContain(".m4a");
    expect(profile.kind).toBe("lossless");
    expect(profile.supportsBitrate).toBe(false);
    expect(profile.requiresPreviewDerivative).toBe(true);
  });

  it("distinguishes M4A/ALAC from M4A/AAC during no-op checks", () => {
    expect(
      isNoOpAudioConversion({ sourceExtension: ".m4a", sourceCodec: "alac", targetFormat: "alac" }),
    ).toBe(true);
    expect(
      isNoOpAudioConversion({ sourceExtension: ".m4a", sourceCodec: "aac", targetFormat: "alac" }),
    ).toBe(false);
    expect(getCompatibleTargetFormats("to-format", "alac")).toEqual(["alac"]);
    expect(getCompatibleTargetFormats("from-format", "alac")).not.toContain("alac");
  });

  it("registers ALAC Converter at /tools/alac-converter", () => {
    expect(
      searchTools("alac converter", "audio").some(
        (t) => t.id === "audio-convert-alac" && t.route === "/tools/alac-converter",
      ),
    ).toBe(true);
  });
});
