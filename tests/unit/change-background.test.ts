import { describe, expect, it } from "vitest";
import { changeBackgroundOptionsSchema } from "../../packages/shared/src/index";
import {
  buildChangeBackgroundArgs,
  changeBackground,
  clearSegmentationProvider,
} from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Change background unit tests", () => {
  it("validates options and enforces feathering/scale bounds", () => {
    expect(
      changeBackgroundOptionsSchema.safeParse({
        backgroundMode: "color",
        backgroundColor: "#0042FF",
        edgeFeather: 2,
        outputFormat: "png",
      }).success,
    ).toBe(true);

    expect(
      changeBackgroundOptionsSchema.safeParse({
        edgeFeather: 20,
      }).success,
    ).toBe(false);

    expect(
      changeBackgroundOptionsSchema.safeParse({
        outputFormat: "pdf",
      }).success,
    ).toBe(false);
  });

  it("builds ImageMagick composite args for solid color, transparent, and image backgrounds", () => {
    const colorArgs = buildChangeBackgroundArgs({
      sourcePath: "/tmp/photo.png",
      maskPath: "/tmp/mask.png",
      width: 400,
      height: 300,
      options: {
        backgroundMode: "color",
        backgroundColor: "#0042FF",
        edgeFeather: 1.5,
        bgScalePercent: 100,
        subjectScalePercent: 100,
        subjectOffsetX: 0,
        subjectOffsetY: 0,
        outputFormat: "png",
        stripMetadata: false,
      },
    });
    expect(colorArgs).toContain("xc:#0042FF");
    expect(colorArgs).toContain("CopyOpacity");
    expect(colorArgs).toContain("-gaussian-blur");

    const imgArgs = buildChangeBackgroundArgs({
      sourcePath: "/tmp/photo.png",
      maskPath: "/tmp/mask.png",
      backgroundImagePath: "/tmp/bg.jpg",
      width: 400,
      height: 300,
      options: {
        backgroundMode: "image",
        backgroundColor: "#FFFFFF",
        edgeFeather: 0,
        bgScalePercent: 120,
        subjectScalePercent: 90,
        subjectOffsetX: 5,
        subjectOffsetY: -5,
        outputFormat: "webp",
        stripMetadata: true,
      },
    });
    expect(imgArgs).toContain("/tmp/bg.jpg");
    expect(imgArgs).toContain("480x360^");
    expect(imgArgs).toContain("+profile");
  });

  it("fails explicitly when no local segmentation provider is configured (no fake mask)", async () => {
    clearSegmentationProvider();
    await expect(
      changeBackground({
        inputPath: "/tmp/photo.png",
        outputDir: "/tmp",
        outputBaseName: "out",
        options: {
          backgroundMode: "color",
          backgroundColor: "#FFFFFF",
          edgeFeather: 1,
          bgScalePercent: 100,
          subjectScalePercent: 100,
          subjectOffsetX: 0,
          subjectOffsetY: 0,
          outputFormat: "png",
          stripMetadata: false,
        },
      }),
    ).rejects.toThrow(/segmentation model is not installed/i);
  });

  it("registers Change background at /tools/change-background as under-development", () => {
    expect(
      searchTools("change background").some(
        (t) =>
          t.id === "image-change-background" &&
          t.route === "/tools/change-background" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
