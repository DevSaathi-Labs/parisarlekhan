import { describe, expect, it } from "vitest";
import {
  BLUR_STRENGTH_DEFAULT,
  BLUR_STRENGTH_MAX,
  BLUR_STRENGTH_MIN,
  blurImageOptionsSchema,
} from "../../packages/shared/src/index";
import {
  buildBlurArgs,
  chooseDefaultBlurFormat,
} from "../../packages/media-engine/src/workflows/blur-image";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Blur image unit tests", () => {
  it("validates blur strength bounds via Zod", () => {
    expect(blurImageOptionsSchema.safeParse({ strength: BLUR_STRENGTH_MIN }).success).toBe(true);
    expect(blurImageOptionsSchema.safeParse({ strength: BLUR_STRENGTH_DEFAULT }).success).toBe(true);
    expect(blurImageOptionsSchema.safeParse({ strength: BLUR_STRENGTH_MAX }).success).toBe(true);
    expect(blurImageOptionsSchema.safeParse({ strength: 0 }).success).toBe(false);
    expect(blurImageOptionsSchema.safeParse({ strength: 50 }).success).toBe(false);
    expect(blurImageOptionsSchema.safeParse({ outputFormat: "pdf" }).success).toBe(false);
  });

  it("defaults to alpha-preserving format when source has transparency", () => {
    expect(
      chooseDefaultBlurFormat({
        format: "PNG",
        width: 100,
        height: 100,
        hasAlpha: true,
        frameCount: 1,
      }),
    ).toBe("png");
    expect(
      chooseDefaultBlurFormat({
        format: "WEBP",
        width: 100,
        height: 100,
        hasAlpha: true,
        frameCount: 1,
      }),
    ).toBe("webp");
    expect(
      chooseDefaultBlurFormat({
        format: "JPEG",
        width: 100,
        height: 100,
        hasAlpha: false,
        frameCount: 1,
      }),
    ).toBe("jpeg");
  });

  it("builds safe Gaussian blur args preserving alpha and flattening only when needed", () => {
    const pngArgs = buildBlurArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: { format: "PNG", width: 100, height: 100, hasAlpha: true, frameCount: 1 },
      targetFormat: "PNG",
      options: { strength: 6, matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(pngArgs).toContain("-channel");
    expect(pngArgs).toContain("RGBA");
    expect(pngArgs).toContain("-gaussian-blur");
    expect(pngArgs).toContain("0x6.00");
    expect(pngArgs).toContain("+channel");
    expect(pngArgs).not.toContain("remove");

    const jpegArgs = buildBlurArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: { format: "PNG", width: 100, height: 100, hasAlpha: true, frameCount: 1 },
      targetFormat: "JPEG",
      options: { strength: 6, matteColor: "#0042FF", stripMetadata: true },
    });
    expect(jpegArgs).toContain("-background");
    expect(jpegArgs).toContain("#0042FF");
    expect(jpegArgs).toContain("remove");
    expect(jpegArgs).toContain("+profile");
  });

  it("registers Blur image at /tools/blur-image as under-development", () => {
    const hits = searchTools("blur image");
    expect(
      hits.some(
        (t) =>
          t.id === "image-blur-image" &&
          t.route === "/tools/blur-image" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
