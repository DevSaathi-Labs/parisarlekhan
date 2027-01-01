import { describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_PROFILES,
  getCompatibleTargetFormats,
  isNoOpAudioConversion,
} from "../../packages/shared/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("OGG Converter unit tests", () => {
  it("models OGG Vorbis with libvorbis preferred encoder", () => {
    const profile = AUDIO_FORMAT_PROFILES.ogg;
    expect(profile.container).toBe("ogg");
    expect(profile.codec).toBe("vorbis");
    expect(profile.encoderCandidates[0]).toBe("libvorbis");
    expect(profile.extensions).toContain(".ogg");
    expect(profile.browserPlayable).toBe(true);
  });

  it("distinguishes Ogg Vorbis from Ogg Opus in no-op detection", () => {
    expect(
      isNoOpAudioConversion({ sourceExtension: ".ogg", sourceCodec: "vorbis", targetFormat: "ogg" }),
    ).toBe(true);
    expect(
      isNoOpAudioConversion({ sourceExtension: ".ogg", sourceCodec: "opus", targetFormat: "ogg" }),
    ).toBe(false);
    expect(getCompatibleTargetFormats("to-format", "ogg")).toEqual(["ogg"]);
    expect(getCompatibleTargetFormats("from-format", "ogg")).not.toContain("ogg");
  });

  it("registers OGG Converter at /tools/ogg-converter", () => {
    expect(
      searchTools("ogg converter", "audio").some(
        (t) => t.id === "audio-convert-ogg" && t.route === "/tools/ogg-converter",
      ),
    ).toBe(true);
  });
});
