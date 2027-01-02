import { describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_PROFILES,
  getCompatibleTargetFormats,
  isNoOpAudioConversion,
} from "../../packages/shared/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("AMR Converter unit tests", () => {
  it("models AMR-NB as 8 kHz mono speech format with optional encoder candidate", () => {
    const profile = AUDIO_FORMAT_PROFILES.amr;
    expect(profile.container).toBe("amr");
    expect(profile.codec).toBe("amr_nb");
    expect(profile.extensions).toContain(".amr");
    expect(profile.supportedSampleRates).toEqual([8000]);
    expect(profile.supportedChannelLayouts).toEqual(["mono"]);
    expect(profile.encoderCandidates).toContain("libopencore_amrnb");
    expect(profile.browserPlayable).toBe(false);
    expect(profile.requiresPreviewDerivative).toBe(true);
  });

  it("supports two-direction targets and detects same-codec AMR no-op", () => {
    expect(getCompatibleTargetFormats("to-format", "amr")).toEqual(["amr"]);
    const fromAmr = getCompatibleTargetFormats("from-format", "amr");
    expect(fromAmr).toContain("wav");
    expect(fromAmr).toContain("mp3");
    expect(fromAmr).not.toContain("amr");

    expect(
      isNoOpAudioConversion({ sourceExtension: ".amr", sourceCodec: "amr_nb", targetFormat: "amr" }),
    ).toBe(true);
  });

  it("registers AMR Converter at /tools/amr-converter", () => {
    expect(
      searchTools("amr converter", "audio").some(
        (t) => t.id === "audio-convert-amr" && t.route === "/tools/amr-converter",
      ),
    ).toBe(true);
  });
});
