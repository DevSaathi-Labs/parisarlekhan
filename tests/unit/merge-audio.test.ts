import { describe, expect, it } from "vitest";
import { mergeAudioOptionsSchema } from "../../packages/shared/src/index";
import { buildMergeAudioArgs } from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Merge audio unit tests", () => {
  it("validates gap bounds and output format via Zod", () => {
    expect(mergeAudioOptionsSchema.safeParse({ gapSeconds: 0 }).success).toBe(true);
    expect(mergeAudioOptionsSchema.safeParse({ gapSeconds: 2.5, normalize: true }).success).toBe(
      true,
    );
    expect(mergeAudioOptionsSchema.safeParse({ gapSeconds: 30 }).success).toBe(false);
  });

  it("builds normalized concat filtergraph with and without silence gaps", () => {
    const gapless = buildMergeAudioArgs({
      audioPaths: ["/tmp/1.mp3", "/tmp/2.wav"],
      outputPath: "/tmp/out.mp3",
      options: { gapSeconds: 0, normalize: false, outputFormat: "mp3" },
    });
    expect(gapless.join(" ")).toContain("concat=n=2:v=0:a=1");
    expect(gapless.join(" ")).not.toContain("anullsrc");

    const gapped = buildMergeAudioArgs({
      audioPaths: ["/tmp/1.mp3", "/tmp/2.wav"],
      outputPath: "/tmp/out.mp3",
      options: { gapSeconds: 1.5, normalize: true, outputFormat: "mp3" },
    });
    expect(gapped.join(" ")).toContain("anullsrc=r=44100:cl=stereo:d=1.500");
    expect(gapped.join(" ")).toContain("concat=n=3:v=0:a=1");
    expect(gapped.join(" ")).toContain("loudnorm");
  });

  it("registers Merge audio at /tools/merge-audio", () => {
    expect(
      searchTools("merge audio", "audio").some(
        (t) => t.id === "audio-merge-audio" && t.route === "/tools/merge-audio",
      ),
    ).toBe(true);
  });
});
