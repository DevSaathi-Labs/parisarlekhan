import { describe, expect, it } from "vitest";
import {
  removeNoiseOptionsSchema,
  resolveNoiseReductionParams,
} from "../../packages/shared/src/index";
import { buildRemoveNoiseArgs } from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Remove noise unit tests", () => {
  it("validates bounds and resolves preset parameters", () => {
    expect(removeNoiseOptionsSchema.safeParse({ preset: "balanced" }).success).toBe(true);
    expect(
      removeNoiseOptionsSchema.safeParse({ preset: "custom", reductionDb: 60 }).success,
    ).toBe(false);
    expect(
      resolveNoiseReductionParams({
        preset: "light",
        reductionDb: 16,
        noiseFloorDb: -25,
        outputFormat: "wav",
      }),
    ).toEqual({ nr: 8, nf: -30 });
    expect(
      resolveNoiseReductionParams({
        preset: "strong",
        reductionDb: 16,
        noiseFloorDb: -25,
        outputFormat: "wav",
      }),
    ).toEqual({ nr: 26, nf: -20 });
  });

  it("builds FFmpeg afftdn args with metadata preservation", () => {
    const args = buildRemoveNoiseArgs({
      inputPath: "/tmp/in.wav",
      outputPath: "/tmp/out.wav",
      options: {
        preset: "balanced",
        reductionDb: 16,
        noiseFloorDb: -25,
        outputFormat: "wav",
      },
    });
    expect(args.join(" ")).toContain("afftdn=nr=16:nf=-25:tn=1");
    expect(args).toContain("-map_metadata");
  });

  it("registers Remove noise at /tools/remove-noise", () => {
    expect(
      searchTools("remove noise", "audio").some(
        (t) => t.id === "audio-remove-noise" && t.route === "/tools/remove-noise",
      ),
    ).toBe(true);
  });
});
