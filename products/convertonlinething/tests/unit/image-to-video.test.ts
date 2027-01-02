import { describe, expect, it } from "vitest";
import {
  getImageToVideoDimensions,
  imageToVideoOptionsSchema,
} from "../../packages/shared/src/index";
import { buildImageToVideoArgs } from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Image to video unit tests", () => {
  it("validates duration, aspect ratio, motion, and frame rate options", () => {
    expect(
      imageToVideoOptionsSchema.safeParse({
        durationSeconds: 5,
        aspectRatio: "16:9",
        resolution: "1080p",
        fitMode: "fit",
        backgroundColor: "#000000",
        motion: "zoom-in",
        fps: 30,
      }).success,
    ).toBe(true);
    expect(imageToVideoOptionsSchema.safeParse({ durationSeconds: 120 }).success).toBe(false);
    expect(imageToVideoOptionsSchema.safeParse({ fps: 45 }).success).toBe(false);
  });

  it("computes correct canvas dimensions for 16:9, 9:16, and 1:1", () => {
    expect(getImageToVideoDimensions("16:9", "1080p")).toEqual({ width: 1920, height: 1080 });
    expect(getImageToVideoDimensions("9:16", "720p")).toEqual({ width: 720, height: 1280 });
    expect(getImageToVideoDimensions("1:1", "1080p")).toEqual({ width: 1080, height: 1080 });
  });

  it("builds FFmpeg args with yuv420p, faststart, -an, and zoompan for motion presets", () => {
    const staticArgs = buildImageToVideoArgs({
      imagePath: "/tmp/img.png",
      outputPath: "/tmp/out.mp4",
      options: {
        durationSeconds: 4,
        aspectRatio: "16:9",
        resolution: "720p",
        fitMode: "fit",
        backgroundColor: "#0042FF",
        motion: "static",
        fps: 24,
      },
    });
    expect(staticArgs).toContain("-loop");
    expect(staticArgs).toContain("-an");
    expect(staticArgs).toContain("yuv420p");
    expect(staticArgs).toContain("+faststart");
    expect(staticArgs.join(" ")).toContain("0x0042FF");

    const zoomArgs = buildImageToVideoArgs({
      imagePath: "/tmp/img.png",
      outputPath: "/tmp/out.mp4",
      options: {
        durationSeconds: 5,
        aspectRatio: "1:1",
        resolution: "1080p",
        fitMode: "fill",
        backgroundColor: "#000000",
        motion: "pan-right",
        fps: 30,
      },
    });
    expect(zoomArgs.join(" ")).toContain("zoompan=");
    expect(zoomArgs.join(" ")).toContain("force_original_aspect_ratio=increase");
  });

  it("registers Image to video at /tools/image-to-video as under-development", () => {
    expect(
      searchTools("image to video").some(
        (t) =>
          t.id === "image-image-to-video" &&
          t.route === "/tools/image-to-video" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
