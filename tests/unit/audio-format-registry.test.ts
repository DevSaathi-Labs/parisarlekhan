import { describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_PROFILES,
  AUDIO_TARGET_FORMATS,
  getCompatibleTargetFormats,
  isNoOpAudioConversion,
} from "../../packages/shared/src/index";

describe("Audio Format Converter Registry (11 Formats)", () => {
  it("defines complete profiles for all 11 audio formats", () => {
    expect(AUDIO_TARGET_FORMATS).toHaveLength(11);
    for (const fmt of AUDIO_TARGET_FORMATS) {
      const profile = AUDIO_FORMAT_PROFILES[fmt];
      expect(profile).toBeDefined();
      expect(profile.extensions.length).toBeGreaterThan(0);
      expect(profile.encoderCandidates.length).toBeGreaterThan(0);
      expect(profile.muxerCandidates.length).toBeGreaterThan(0);
    }
  });

  it("distinguishes containers from codecs accurately", () => {
    expect(AUDIO_FORMAT_PROFILES.m4a.container).toBe("mp4");
    expect(AUDIO_FORMAT_PROFILES.m4a.codec).toBe("aac");
    expect(AUDIO_FORMAT_PROFILES.alac.container).toBe("mp4");
    expect(AUDIO_FORMAT_PROFILES.alac.codec).toBe("alac");
    expect(AUDIO_FORMAT_PROFILES.ogg.container).toBe("ogg");
    expect(AUDIO_FORMAT_PROFILES.ogg.codec).toBe("vorbis");
    expect(AUDIO_FORMAT_PROFILES.opus.container).toBe("ogg");
    expect(AUDIO_FORMAT_PROFILES.opus.codec).toBe("opus");
  });

  it("detects no-op same-codec conversions without confusing M4A/AAC vs M4A/ALAC", () => {
    expect(
      isNoOpAudioConversion({ sourceExtension: ".mp3", sourceCodec: "mp3", targetFormat: "mp3" }),
    ).toBe(true);
    expect(
      isNoOpAudioConversion({ sourceExtension: ".m4a", sourceCodec: "aac", targetFormat: "m4a" }),
    ).toBe(true);
    expect(
      isNoOpAudioConversion({ sourceExtension: ".m4a", sourceCodec: "alac", targetFormat: "m4a" }),
    ).toBe(false);
    expect(
      isNoOpAudioConversion({ sourceExtension: ".m4a", sourceCodec: "aac", targetFormat: "alac" }),
    ).toBe(false);
    expect(
      isNoOpAudioConversion({ sourceExtension: ".ogg", sourceCodec: "opus", targetFormat: "ogg" }),
    ).toBe(false);
  });

  it("computes two-direction target lists properly", () => {
    expect(getCompatibleTargetFormats("to-format", "mp3")).toEqual(["mp3"]);
    const fromMp3 = getCompatibleTargetFormats("from-format", "mp3");
    expect(fromMp3).not.toContain("mp3");
    expect(fromMp3).toHaveLength(10);
  });
});
