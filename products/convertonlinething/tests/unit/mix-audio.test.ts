import { describe, expect, it } from "vitest";
import { mixAudioOptionsSchema } from "../../packages/shared/src/index";
import { buildMixAudioArgs } from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Mix audio unit tests", () => {
  it("validates track counts and per-track controls via Zod", () => {
    expect(
      mixAudioOptionsSchema.safeParse({
        tracks: [{ volumePercent: 100 }, { volumePercent: 50, pan: -0.5, delaySeconds: 2 }],
      }).success,
    ).toBe(true);
    expect(mixAudioOptionsSchema.safeParse({ tracks: [{ volumePercent: 100 }] }).success).toBe(
      false,
    );
  });

  it("builds simultaneous amix filtergraph with mute/solo, pan, delay and limiter", () => {
    const args = buildMixAudioArgs({
      audioPaths: ["/tmp/a.mp3", "/tmp/b.wav"],
      outputPath: "/tmp/out.mp3",
      options: {
        tracks: [
          { volumePercent: 100, muted: false, solo: false, pan: -1, delaySeconds: 0 },
          { volumePercent: 50, muted: false, solo: false, pan: 1, delaySeconds: 1.5 },
        ],
        durationMode: "longest",
        normalize: false,
        preventClipping: true,
        outputFormat: "mp3",
      },
    });
    const fc = args.join(" ");
    expect(fc).toContain("amix=inputs=2:duration=longest");
    expect(fc).toContain("adelay=1500|1500");
    expect(fc).toContain("alimiter=limit=0.891:level=disabled");

    const soloArgs = buildMixAudioArgs({
      audioPaths: ["/tmp/a.mp3", "/tmp/b.wav"],
      outputPath: "/tmp/out.mp3",
      options: {
        tracks: [
          { volumePercent: 100, muted: false, solo: true, pan: 0, delaySeconds: 0 },
          { volumePercent: 100, muted: false, solo: false, pan: 0, delaySeconds: 0 },
        ],
        durationMode: "longest",
        normalize: false,
        preventClipping: true,
        outputFormat: "mp3",
      },
    });
    expect(soloArgs.join(" ")).not.toContain("amix=");
  });

  it("registers Mix audio at /tools/mix-audio", () => {
    expect(
      searchTools("mix audio", "audio").some(
        (t) => t.id === "audio-mix-audio" && t.route === "/tools/mix-audio",
      ),
    ).toBe(true);
  });
});
