import { describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_PROFILES,
  getCompatibleTargetFormats,
  isNoOpAudioConversion,
} from "../../packages/shared/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("AIFF Converter unit tests", () => {
  it("uses big-endian PCM AIFF profile with honest browser playback flag", () => {
    const profile = AUDIO_FORMAT_PROFILES.aiff;
    expect(profile.container).toBe("aiff");
    expect(profile.codec).toBe("pcm_s16be");
    expect(profile.kind).toBe("pcm");
    expect(profile.encoderCandidates).toContain("pcm_s16be");
    expect(profile.encoderCandidates).toContain("pcm_s24be");
    expect(profile.requiresPreviewDerivative).toBe(true);
    expect(profile.browserPlayable).toBe(false);
  });

  it("supports two-direction targets and detects same-codec AIFF no-op", () => {
    expect(getCompatibleTargetFormats("to-format", "aiff")).toEqual(["aiff"]);
    const fromAiff = getCompatibleTargetFormats("from-format", "aiff");
    expect(fromAiff).toContain("wav");
    expect(fromAiff).toContain("flac");
    expect(fromAiff).toContain("mp3");
    expect(fromAiff).not.toContain("aiff");

    expect(
      isNoOpAudioConversion({ sourceExtension: ".aiff", sourceCodec: "pcm_s16be", targetFormat: "aiff" }),
    ).toBe(true);
    expect(
      isNoOpAudioConversion({ sourceExtension: ".wav", sourceCodec: "pcm_s16le", targetFormat: "aiff" }),
    ).toBe(false);
  });

  it("registers AIFF Converter at /tools/aiff-converter", () => {
    expect(
      searchTools("aiff converter", "audio").some(
        (t) => t.id === "audio-convert-aiff" && t.route === "/tools/aiff-converter",
      ),
    ).toBe(true);
  });
});
