import { describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_PROFILES,
  getCompatibleTargetFormats,
  isNoOpAudioConversion,
} from "../../packages/shared/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("WMA Converter unit tests", () => {
  it("models WMA as ASF container with distinct encoder vs decoder variants", () => {
    const profile = AUDIO_FORMAT_PROFILES.wma;
    expect(profile.container).toBe("asf");
    expect(profile.codec).toBe("wmav2");
    expect(profile.encoderCandidates).toEqual(["wmav2", "wmav1"]);
    expect(profile.decoderCandidates).toContain("wmapro");
    expect(profile.decoderCandidates).toContain("wmalossless");
    expect(profile.browserPlayable).toBe(false);
    expect(profile.requiresPreviewDerivative).toBe(true);
  });

  it("supports two-direction targets and detects same-codec WMA no-op", () => {
    expect(getCompatibleTargetFormats("to-format", "wma")).toEqual(["wma"]);
    const fromWma = getCompatibleTargetFormats("from-format", "wma");
    expect(fromWma).toContain("mp3");
    expect(fromWma).toContain("wav");
    expect(fromWma).toContain("flac");
    expect(fromWma).not.toContain("wma");

    expect(
      isNoOpAudioConversion({ sourceExtension: ".wma", sourceCodec: "wmav2", targetFormat: "wma" }),
    ).toBe(true);
  });

  it("registers WMA Converter at /tools/wma-converter", () => {
    expect(
      searchTools("wma converter", "audio").some(
        (t) => t.id === "audio-convert-wma" && t.route === "/tools/wma-converter",
      ),
    ).toBe(true);
  });
});
