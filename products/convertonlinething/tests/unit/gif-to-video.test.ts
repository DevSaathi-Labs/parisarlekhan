import { describe, expect, it } from "vitest";
import { gifToVideoOptionsSchema } from "../../packages/shared/src/index";
import { buildGifToVideoArgs } from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("GIF to video unit tests", () => {
  it("validates loop count, fps mode, and aspect ratio bounds", () => {
    expect(
      gifToVideoOptionsSchema.safeParse({
        aspectRatio: "16:9",
        resolution: "1080p",
        fitMode: "fit",
        backgroundColor: "#FFFFFF",
        fpsMode: "source",
        loopCount: 2,
      }).success,
    ).toBe(true);
    expect(gifToVideoOptionsSchema.safeParse({ loopCount: 0 }).success).toBe(false);
    expect(gifToVideoOptionsSchema.safeParse({ loopCount: 50 }).success).toBe(false);
  });

  it("builds FFmpeg args with transparency flattening, yuv420p, faststart, -an, and bounded loop", () => {
    const args = buildGifToVideoArgs({
      gifPath: "/tmp/anim.gif",
      outputPath: "/tmp/out.mp4",
      options: {
        aspectRatio: "9:16",
        resolution: "720p",
        fitMode: "fit",
        backgroundColor: "#0042FF",
        fpsMode: "30",
        loopCount: 3,
      },
    });
    expect(args).toContain("-stream_loop");
    expect(args).toContain("2");
    expect(args).toContain("-ignore_loop");
    expect(args).toContain("-an");
    expect(args).toContain("yuv420p");
    expect(args).toContain("+faststart");
    expect(args.join(" ")).toContain("0x0042FF");
    expect(args.join(" ")).toContain("fps=30");
  });

  it("registers GIF to video at /tools/gif-to-video as under-development", () => {
    expect(
      searchTools("gif to video").some(
        (t) =>
          t.id === "image-gif-to-video" &&
          t.route === "/tools/gif-to-video" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
