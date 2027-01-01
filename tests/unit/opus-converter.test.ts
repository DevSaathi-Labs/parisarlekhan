import { describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_PROFILES,
  getCompatibleTargetFormats,
  isNoOpAudioConversion,
} from "../../packages/shared/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("OPUS Converter unit tests", () => {
  it("uses Ogg Opus profile requiring libopus strictly (no native fallback)", () => {
    const profile = AUDIO_FORMAT_PROFILES.opus;
    expect(profile.container).toBe("ogg");
    expect(profile.codec).toBe("opus");
    expect(profile.encoderCandidates).toEqual(["libopus"]);
    expect(profile.extensions).toContain(".opus");
    expect(profile.supportedSampleRates).toEqual([48000]);
    expect(profile.browserPlayable).toBe(true);
  });

  it("supports two-direction targets and detects same-codec Opus no-op", () => {
    expect(getCompatibleTargetFormats("to-format", "opus")).toEqual(["opus"]);
    const fromOpus = getCompatibleTargetFormats("from-format", "opus");
    expect(fromOpus).toContain("mp3");
    expect(fromOpus).toContain("wav");
    expect(fromOpus).toContain("flac");
    expect(fromOpus).not.toContain("opus");

    expect(
      isNoOpAudioConversion({ sourceExtension: ".opus", sourceCodec: "opus", targetFormat: "opus" }),
    ).toBe(true);
    expect(
      isNoOpAudioConversion({ sourceExtension: ".ogg", sourceCodec: "vorbis", targetFormat: "opus" }),
    ).toBe(false);
  });

  it("registers OPUS Converter at /tools/opus-converter", () => {
    expect(
      searchTools("opus converter", "audio").some(
        (t) => t.id === "audio-convert-opus" && t.route === "/tools/opus-converter",
      ),
    ).toBe(true);
  });
});
