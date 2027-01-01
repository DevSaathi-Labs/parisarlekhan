import { describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_PROFILES,
  getCompatibleTargetFormats,
  isNoOpAudioConversion,
} from "../../packages/shared/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("WAV Converter unit tests", () => {
  it("uses PCM WAV profile with pcm_s16le default and 24/32-bit candidates", () => {
    const profile = AUDIO_FORMAT_PROFILES.wav;
    expect(profile.container).toBe("wav");
    expect(profile.codec).toBe("pcm_s16le");
    expect(profile.kind).toBe("pcm");
    expect(profile.encoderCandidates).toContain("pcm_s16le");
    expect(profile.encoderCandidates).toContain("pcm_s24le");
    expect(profile.encoderCandidates).toContain("pcm_f32le");
    expect(profile.supportsBitDepth).toBe(true);
    expect(profile.browserPlayable).toBe(true);
  });

  it("supports two-direction targets and detects same-codec WAV no-op", () => {
    expect(getCompatibleTargetFormats("to-format", "wav")).toEqual(["wav"]);
    const fromWav = getCompatibleTargetFormats("from-format", "wav");
    expect(fromWav).toContain("mp3");
    expect(fromWav).toContain("flac");
    expect(fromWav).toContain("aiff");
    expect(fromWav).not.toContain("wav");

    expect(
      isNoOpAudioConversion({ sourceExtension: ".wav", sourceCodec: "pcm_s16le", targetFormat: "wav" }),
    ).toBe(true);
    expect(
      isNoOpAudioConversion({ sourceExtension: ".mp3", sourceCodec: "mp3", targetFormat: "wav" }),
    ).toBe(false);
  });

  it("registers WAV Converter at /tools/wav-converter", () => {
    expect(
      searchTools("wav converter", "audio").some(
        (t) => t.id === "audio-convert-wav" && t.route === "/tools/wav-converter",
      ),
    ).toBe(true);
  });
});
