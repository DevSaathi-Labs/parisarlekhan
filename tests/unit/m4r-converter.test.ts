import { describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_PROFILES,
  getCompatibleTargetFormats,
  isNoOpAudioConversion,
} from "../../packages/shared/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("M4R Converter unit tests", () => {
  it("models M4R as AAC inside MP4 container with .m4r extension", () => {
    const profile = AUDIO_FORMAT_PROFILES.m4r;
    expect(profile.container).toBe("mp4");
    expect(profile.codec).toBe("aac");
    expect(profile.extensions).toContain(".m4r");
    expect(profile.requiresPreviewDerivative).toBe(true);
    expect(profile.browserPlayable).toBe(false);
  });

  it("supports two-direction targets and detects same-codec M4R no-op", () => {
    expect(getCompatibleTargetFormats("to-format", "m4r")).toEqual(["m4r"]);
    const fromM4r = getCompatibleTargetFormats("from-format", "m4r");
    expect(fromM4r).toContain("mp3");
    expect(fromM4r).toContain("wav");
    expect(fromM4r).toContain("m4a");
    expect(fromM4r).not.toContain("m4r");

    expect(
      isNoOpAudioConversion({ sourceExtension: ".m4r", sourceCodec: "aac", targetFormat: "m4r" }),
    ).toBe(true);
  });

  it("registers M4R Converter at /tools/m4r-converter", () => {
    expect(
      searchTools("m4r converter", "audio").some(
        (t) => t.id === "audio-convert-m4r" && t.route === "/tools/m4r-converter",
      ),
    ).toBe(true);
  });
});
