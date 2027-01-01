import { describe, expect, it } from "vitest";
import { increaseVolumeOptionsSchema } from "../../packages/shared/src/index";
import { buildIncreaseVolumeFilter } from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Increase volume unit tests", () => {
  it("validates gain, peak, and loudness options via Zod", () => {
    expect(increaseVolumeOptionsSchema.safeParse({ mode: "gain", gainDb: 6 }).success).toBe(true);
    expect(increaseVolumeOptionsSchema.safeParse({ mode: "gain", gainDb: 50 }).success).toBe(false);
    expect(increaseVolumeOptionsSchema.safeParse({ mode: "loudness", targetLufs: -14 }).success).toBe(true);
    expect(increaseVolumeOptionsSchema.safeParse({ mode: "loudness", targetLufs: -2 }).success).toBe(false);
  });

  it("builds distinct filters for gain, peak, and loudness normalization", () => {
    expect(
      buildIncreaseVolumeFilter({
        mode: "gain",
        gainDb: 6,
        targetLufs: -14,
        preventClipping: true,
        outputFormat: "mp3",
      }),
    ).toBe("volume=6.00dB,alimiter=limit=0.891:level=disabled");

    expect(
      buildIncreaseVolumeFilter(
        {
          mode: "peak",
          gainDb: 0,
          targetLufs: -14,
          preventClipping: true,
          outputFormat: "mp3",
        },
        5.25,
      ),
    ).toBe("volume=5.25dB,alimiter=limit=0.891:level=disabled");

    expect(
      buildIncreaseVolumeFilter({
        mode: "loudness",
        gainDb: 0,
        targetLufs: -16,
        preventClipping: true,
        outputFormat: "mp3",
      }),
    ).toBe("loudnorm=I=-16.0:TP=-1.5:LRA=11");
  });

  it("registers Increase volume at /tools/increase-volume", () => {
    expect(
      searchTools("increase volume", "audio").some(
        (t) => t.id === "audio-increase-volume" && t.route === "/tools/increase-volume",
      ),
    ).toBe(true);
  });
});
