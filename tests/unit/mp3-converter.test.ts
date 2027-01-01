import { describe, expect, it } from "vitest";
import {
  AUDIO_BITRATES,
  AUDIO_FORMAT_PROFILES,
  getCompatibleTargetFormats,
  isNoOpAudioConversion,
} from "../../packages/shared/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("MP3 Converter unit tests", () => {
  it("uses MP3 profile preferring libmp3lame and supports all required bitrates", () => {
    const profile = AUDIO_FORMAT_PROFILES.mp3;
    expect(profile.container).toBe("mp3");
    expect(profile.codec).toBe("mp3");
    expect(profile.encoderCandidates[0]).toBe("libmp3lame");
    expect(profile.browserPlayable).toBe(true);
    expect(profile.supportsArtwork).toBe(true);

    for (const rate of ["128k", "160k", "192k", "224k", "256k", "320k"]) {
      expect(AUDIO_BITRATES).toContain(rate);
    }
  });

  it("supports two-direction targets and detects same-codec MP3 no-op", () => {
    expect(getCompatibleTargetFormats("to-format", "mp3")).toEqual(["mp3"]);
    const fromMp3 = getCompatibleTargetFormats("from-format", "mp3");
    expect(fromMp3).toContain("wav");
    expect(fromMp3).toContain("flac");
    expect(fromMp3).toContain("m4a");
    expect(fromMp3).not.toContain("mp3");

    expect(
      isNoOpAudioConversion({ sourceExtension: ".mp3", sourceCodec: "mp3", targetFormat: "mp3" }),
    ).toBe(true);
    expect(
      isNoOpAudioConversion({ sourceExtension: ".wav", sourceCodec: "pcm_s16le", targetFormat: "mp3" }),
    ).toBe(false);
  });

  it("registers MP3 Converter at /tools/mp3-converter", () => {
    expect(
      searchTools("mp3 converter", "audio").some(
        (t) => t.id === "audio-convert-mp3" && t.route === "/tools/mp3-converter",
      ),
    ).toBe(true);
  });
});
