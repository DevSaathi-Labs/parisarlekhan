import { describe, expect, it } from "vitest";
import { removeSilenceOptionsSchema } from "../../packages/shared/src/index";
import {
  buildRemoveSilenceArgs,
  buildRemoveSilenceFilter,
} from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Remove silence unit tests", () => {
  it("validates options via Zod", () => {
    expect(
      removeSilenceOptionsSchema.safeParse({
        mode: "remove-all",
        thresholdDb: -35,
        minSilenceSeconds: 0.5,
        outputFormat: "mp3",
      }).success,
    ).toBe(true);
    expect(
      removeSilenceOptionsSchema.safeParse({
        thresholdDb: -5,
      }).success,
    ).toBe(false);
  });

  it("builds silenceremove filters for trim-edges and remove-all modes", () => {
    const allFilter = buildRemoveSilenceFilter({
      mode: "remove-all",
      thresholdDb: -40,
      minSilenceSeconds: 0.6,
      outputFormat: "mp3",
    });
    expect(allFilter).toContain("silenceremove=");
    expect(allFilter).toContain("stop_periods=-1");
    expect(allFilter).toContain("-40.0dB");

    const edgeFilter = buildRemoveSilenceFilter({
      mode: "trim-edges",
      thresholdDb: -35,
      minSilenceSeconds: 0.5,
      outputFormat: "wav",
    });
    expect(edgeFilter).toContain("areverse");

    const args = buildRemoveSilenceArgs("/tmp/in.wav", "/tmp/out.mp3", {
      mode: "remove-all",
      thresholdDb: -35,
      minSilenceSeconds: 0.5,
      outputFormat: "mp3",
    });
    expect(args).toContain("-af");
    expect(args).toContain("libmp3lame");
  });

  it("registers Remove silence at /tools/remove-silence", () => {
    expect(
      searchTools("remove silence", "audio").some(
        (t) => t.id === "audio-remove-silence" && t.route === "/tools/remove-silence",
      ),
    ).toBe(true);
  });
});
