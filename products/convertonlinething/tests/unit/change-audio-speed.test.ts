import { describe, expect, it } from "vitest";
import { changeAudioSpeedOptionsSchema } from "../../packages/shared/src/index";
import {
  buildAtempoChain,
  buildChangeAudioSpeedArgs,
} from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Change audio speed unit tests", () => {
  it("validates speed bounds via Zod", () => {
    expect(changeAudioSpeedOptionsSchema.safeParse({ speed: 0.25 }).success).toBe(true);
    expect(changeAudioSpeedOptionsSchema.safeParse({ speed: 4 }).success).toBe(true);
    expect(changeAudioSpeedOptionsSchema.safeParse({ speed: 0 }).success).toBe(false);
    expect(changeAudioSpeedOptionsSchema.safeParse({ speed: -1 }).success).toBe(false);
    expect(changeAudioSpeedOptionsSchema.safeParse({ speed: 10 }).success).toBe(false);
  });

  it("chains valid atempo stages inside [0.5, 2.0]", () => {
    expect(buildAtempoChain(1)).toBe("anull");
    expect(buildAtempoChain(1.5)).toBe("atempo=1.5");
    expect(buildAtempoChain(4)).toBe("atempo=2,atempo=2");
    expect(buildAtempoChain(0.25)).toBe("atempo=0.5,atempo=0.5");
  });

  it("uses atempo for pitch preservation and asetrate only when opted out", () => {
    const preserved = buildChangeAudioSpeedArgs({
      inputPath: "/tmp/in.mp3",
      outputPath: "/tmp/out.mp3",
      sampleRate: 44100,
      options: { speed: 1.5, preservePitch: true, outputFormat: "mp3" },
    });
    expect(preserved).toContain("atempo=1.5");
    expect(preserved).toContain("-map_metadata");

    const shifted = buildChangeAudioSpeedArgs({
      inputPath: "/tmp/in.mp3",
      outputPath: "/tmp/out.mp3",
      sampleRate: 44100,
      options: { speed: 2, preservePitch: false, outputFormat: "mp3" },
    });
    expect(shifted.join(" ")).toContain("asetrate=88200");
  });

  it("registers Change speed at /tools/change-speed", () => {
    expect(
      searchTools("change speed", "audio").some(
        (t) => t.id === "audio-change-speed" && t.route === "/tools/change-speed",
      ),
    ).toBe(true);
  });
});
