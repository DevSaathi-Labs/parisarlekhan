import { describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_PROFILES,
  getCompatibleTargetFormats,
  isNoOpAudioConversion,
} from "../../packages/shared/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("FLAC Converter unit tests", () => {
  it("uses lossless native FLAC profile without lossy bitrate controls", () => {
    const profile = AUDIO_FORMAT_PROFILES.flac;
    expect(profile.container).toBe("flac");
    expect(profile.codec).toBe("flac");
    expect(profile.kind).toBe("lossless");
    expect(profile.supportsBitrate).toBe(false);
    expect(profile.supportsCompressionLevel).toBe(true);
    expect(profile.supportsArtwork).toBe(true);
    expect(profile.browserPlayable).toBe(true);
  });

  it("supports two-direction targets and detects same-codec FLAC no-op", () => {
    expect(getCompatibleTargetFormats("to-format", "flac")).toEqual(["flac"]);
    const fromFlac = getCompatibleTargetFormats("from-format", "flac");
    expect(fromFlac).toContain("wav");
    expect(fromFlac).toContain("mp3");
    expect(fromFlac).toContain("alac");
    expect(fromFlac).not.toContain("flac");

    expect(
      isNoOpAudioConversion({ sourceExtension: ".flac", sourceCodec: "flac", targetFormat: "flac" }),
    ).toBe(true);
    expect(
      isNoOpAudioConversion({ sourceExtension: ".wav", sourceCodec: "pcm_s16le", targetFormat: "flac" }),
    ).toBe(false);
  });

  it("registers FLAC Converter at /tools/flac-converter", () => {
    expect(
      searchTools("flac converter", "audio").some(
        (t) => t.id === "audio-convert-flac" && t.route === "/tools/flac-converter",
      ),
    ).toBe(true);
  });
});
