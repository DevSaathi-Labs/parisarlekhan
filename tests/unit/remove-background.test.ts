import { describe, expect, it } from "vitest";
import { removeBackgroundOptionsSchema } from "../../packages/shared/src/index";
import {
  clearSegmentationProvider,
  removeBackground,
} from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Remove background unit tests", () => {
  it("restricts output format to alpha-capable PNG/WebP and validates feather bounds", () => {
    expect(
      removeBackgroundOptionsSchema.safeParse({
        edgeFeather: 1.5,
        outputFormat: "png",
      }).success,
    ).toBe(true);
    expect(
      removeBackgroundOptionsSchema.safeParse({
        outputFormat: "webp",
      }).success,
    ).toBe(true);
    expect(
      removeBackgroundOptionsSchema.safeParse({
        outputFormat: "jpeg",
      }).success,
    ).toBe(false);
    expect(
      removeBackgroundOptionsSchema.safeParse({
        edgeFeather: 12,
      }).success,
    ).toBe(false);
  });

  it("fails explicitly when no local segmentation provider is installed (no white-fill fake)", async () => {
    clearSegmentationProvider();
    await expect(
      removeBackground({
        inputPath: "/tmp/photo.png",
        outputDir: "/tmp",
        outputBaseName: "out",
        options: {
          edgeFeather: 1,
          outputFormat: "png",
          stripMetadata: false,
        },
      }),
    ).rejects.toThrow(/segmentation model is not installed/i);
  });

  it("registers Remove background at /tools/remove-background as under-development", () => {
    expect(
      searchTools("remove background").some(
        (t) =>
          t.id === "image-remove-background" &&
          t.route === "/tools/remove-background" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
