import { describe, expect, it } from "vitest";
import {
  cropImageOptionsSchema,
  validateCropBounds,
} from "../../packages/shared/src/index";
import {
  buildCropArgs,
  getOrientedDimensions,
} from "../../packages/media-engine/src/workflows/cut-image";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Cut image unit tests", () => {
  it("validates crop rectangles and rejects zero-sized or out-of-bounds crops", () => {
    expect(validateCropBounds({ x: 0, y: 0, width: 100, height: 80 }, 200, 150).valid).toBe(true);
    expect(validateCropBounds({ x: 100, y: 70, width: 100, height: 80 }, 200, 150).valid).toBe(true);
    // 1x1 pixel boundary at bottom-right corner
    expect(validateCropBounds({ x: 199, y: 149, width: 1, height: 1 }, 200, 150).valid).toBe(true);
    expect(validateCropBounds({ x: 200, y: 149, width: 1, height: 1 }, 200, 150).valid).toBe(false);
    expect(validateCropBounds({ x: 101, y: 70, width: 100, height: 80 }, 200, 150).valid).toBe(false);
    expect(validateCropBounds({ x: -1, y: 0, width: 10, height: 10 }, 200, 150).valid).toBe(false);
    expect(validateCropBounds({ x: 0, y: 0, width: 0, height: 10 }, 200, 150).valid).toBe(false);

    expect(cropImageOptionsSchema.safeParse({ x: 0, y: 0, width: 50, height: 50 }).success).toBe(true);
    expect(cropImageOptionsSchema.safeParse({ x: 0, y: 0, width: 0, height: 50 }).success).toBe(false);
  });

  it("swaps dimensions for all 4 rotated EXIF orientations", () => {
    for (const orientation of ["LeftTop", "RightTop", "RightBottom", "LeftBottom"]) {
      expect(
        getOrientedDimensions({
          format: "JPEG",
          width: 400,
          height: 300,
          hasAlpha: false,
          frameCount: 1,
          orientation,
        }),
      ).toEqual({ width: 300, height: 400 });
    }
    expect(
      getOrientedDimensions({
        format: "JPEG",
        width: 400,
        height: 300,
        hasAlpha: false,
        frameCount: 1,
        orientation: "BottomRight",
      }),
    ).toEqual({ width: 400, height: 300 });
  });

  it("builds ImageMagick crop + repage args after auto-orient", () => {
    const args = buildCropArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: { format: "PNG", width: 200, height: 100, hasAlpha: true, frameCount: 1 },
      targetFormat: "PNG",
      options: { x: 10, y: 20, width: 50, height: 40, matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(args).toContain("-auto-orient");
    expect(args).toContain("-crop");
    expect(args).toContain("50x40+10+20");
    expect(args).toContain("+repage");
  });

  it("registers Cut image at /tools/cut-image as under-development", () => {
    expect(
      searchTools("cut image").some(
        (t) =>
          t.id === "image-cut-image" &&
          t.route === "/tools/cut-image" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
