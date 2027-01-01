import { describe, expect, it } from "vitest";
import { cutAudioOptionsSchema } from "../../packages/shared/src/index";
import { buildCutAudioArgs } from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Cut audio unit tests", () => {
  it("validates start/end bounds and rejects empty or inverted ranges", () => {
    expect(cutAudioOptionsSchema.safeParse({ startSeconds: 0, endSeconds: 5 }).success).toBe(true);
    expect(cutAudioOptionsSchema.safeParse({ startSeconds: 5, endSeconds: 5 }).success).toBe(false);
    expect(cutAudioOptionsSchema.safeParse({ startSeconds: 8, endSeconds: 4 }).success).toBe(false);
  });

  it("builds sample-accurate atrim args for precise mode and copy args for fast mode", () => {
    const precise = buildCutAudioArgs({
      inputPath: "/tmp/in.mp3",
      outputPath: "/tmp/out.mp3",
      options: { startSeconds: 1.5, endSeconds: 4.25, mode: "precise", outputFormat: "mp3" },
    });
    expect(precise.join(" ")).toContain("atrim=start=1.500:end=4.250,asetpts=PTS-STARTPTS");

    const fast = buildCutAudioArgs({
      inputPath: "/tmp/in.mp3",
      outputPath: "/tmp/out.mp3",
      options: { startSeconds: 2, endSeconds: 6, mode: "fast", outputFormat: "mp3" },
    });
    expect(fast).toContain("-c:a");
    expect(fast).toContain("copy");
  });

  it("registers Cut audio at /tools/cut-audio", () => {
    expect(
      searchTools("cut audio", "audio").some(
        (t) => t.id === "audio-cut-audio" && t.route === "/tools/cut-audio",
      ),
    ).toBe(true);
  });
});
