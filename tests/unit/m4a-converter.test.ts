import { describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_PROFILES,
  getCompatibleTargetFormats,
  isNoOpAudioConversion,
} from "../../packages/shared/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("M4A Converter unit tests", () => {
  it("models M4A as MP4 container with AAC default codec", () => {
    const profile = AUDIO_FORMAT_PROFILES.m4a;
    expect(profile.container).toBe("mp4");
    expect(profile.codec).toBe("aac");
    expect(profile.extensions).toContain(".m4a");
    expect(profile.kind).toBe("lossy");
    expect(profile.supportsBitrate).toBe(true);
    expect(profile.supportsArtwork).toBe(true);
    expect(profile.browserPlayable).toBe(true);
  });

  it("distinguishes M4A/AAC from M4A/ALAC in no-op detection", () => {
    expect(
      isNoOpAudioConversion({ sourceExtension: ".m4a", sourceCodec: "aac", targetFormat: "m4a" }),
    ).toBe(true);
    expect(
      isNoOpAudioConversion({ sourceExtension: ".m4a", sourceCodec: "alac", targetFormat: "m4a" }),
    ).toBe(false);
    expect(getCompatibleTargetFormats("to-format", "m4a")).toEqual(["m4a"]);
    expect(getCompatibleTargetFormats("from-format", "m4a")).not.toContain("m4a");
  });

  it("registers M4A Converter at /tools/m4a-converter", () => {
    expect(
      searchTools("m4a converter", "audio").some(
        (t) => t.id === "audio-convert-m4a" && t.route === "/tools/m4a-converter",
      ),
    ).toBe(true);
  });
});
