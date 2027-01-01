import { describe, expect, it } from "vitest";
import { addTransitionOptionsSchema } from "../../packages/shared/src/index";
import { buildAddTransitionArgs } from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Add Transition unit tests", () => {
  it("validates transition options via Zod", () => {
    expect(
      addTransitionOptionsSchema.safeParse({
        mode: "fade-both",
        fadeInSeconds: 2,
        fadeOutSeconds: 3,
        curve: "qsin",
        outputFormat: "mp3",
      }).success,
    ).toBe(true);
    expect(
      addTransitionOptionsSchema.safeParse({
        mode: "fade-in",
        fadeInSeconds: 0,
      }).success,
    ).toBe(false);
    expect(
      addTransitionOptionsSchema.safeParse({
        mode: "crossfade",
        crossfadeSeconds: 2,
      }).success,
    ).toBe(true);
  });

  it("builds afade args for fade-both and rejects durations exceeding clip length", () => {
    const args = buildAddTransitionArgs({
      audioPaths: ["/tmp/a.wav"],
      durationsSeconds: [10],
      outputPath: "/tmp/out.mp3",
      options: {
        mode: "fade-both",
        fadeInSeconds: 2,
        fadeOutSeconds: 3,
        crossfadeSeconds: 2,
        curve: "tri",
        outputFormat: "mp3",
      },
    });
    expect(args).toContain("-af");
    const af = args[args.indexOf("-af") + 1];
    expect(af).toContain("afade=t=in:st=0:d=2.000:curve=tri");
    expect(af).toContain("afade=t=out:st=7.000:d=3.000:curve=tri");
    expect(args).not.toContain("copy");

    expect(() =>
      buildAddTransitionArgs({
        audioPaths: ["/tmp/a.wav"],
        durationsSeconds: [4],
        outputPath: "/tmp/out.mp3",
        options: {
          mode: "fade-both",
          fadeInSeconds: 2.5,
          fadeOutSeconds: 2.5,
          crossfadeSeconds: 2,
          curve: "tri",
          outputFormat: "mp3",
        },
      }),
    ).toThrow(/exceed/i);
  });

  it("builds acrossfade filtergraph for multiple consecutive clips", () => {
    const args = buildAddTransitionArgs({
      audioPaths: ["/tmp/1.wav", "/tmp/2.wav", "/tmp/3.wav"],
      durationsSeconds: [10, 12, 8],
      outputPath: "/tmp/out.wav",
      options: {
        mode: "crossfade",
        fadeInSeconds: 2,
        fadeOutSeconds: 2,
        crossfadeSeconds: 2,
        curve: "esin",
        outputFormat: "wav",
      },
    });
    const fc = args[args.indexOf("-filter_complex") + 1];
    expect(fc).toContain("acrossfade=d=2.000:c1=esin:c2=esin");
    expect(fc).toContain("[x1][a2]acrossfade=");

    expect(() =>
      buildAddTransitionArgs({
        audioPaths: ["/tmp/1.wav", "/tmp/2.wav"],
        durationsSeconds: [10, 1.5],
        outputPath: "/tmp/out.wav",
        options: {
          mode: "crossfade",
          fadeInSeconds: 2,
          fadeOutSeconds: 2,
          crossfadeSeconds: 2,
          curve: "tri",
          outputFormat: "wav",
        },
      }),
    ).toThrow(/exceeds the shortest clip/i);
  });

  it("registers Add transition at /tools/add-transition", () => {
    expect(
      searchTools("add transition", "audio").some(
        (t) => t.id === "audio-add-transition" && t.route === "/tools/add-transition",
      ),
    ).toBe(true);
  });
});
