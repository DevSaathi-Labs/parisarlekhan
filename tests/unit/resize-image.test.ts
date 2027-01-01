import { describe, expect, it } from "vitest";
import {
  calculateFitDimensions,
  resizeImageOptionsSchema,
} from "../../packages/shared/src/index";
import { buildResizeArgs } from "../../packages/media-engine/src/workflows/resize-image";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Resize image unit tests", () => {
  it("calculates aspect-preserving fit dimensions accurately", () => {
    expect(calculateFitDimensions(400, 200, 200, 200)).toEqual({ width: 200, height: 100 });
    expect(calculateFitDimensions(200, 400, 200, 200)).toEqual({ width: 100, height: 200 });
  });

  it("validates resize options via Zod", () => {
    expect(resizeImageOptionsSchema.safeParse({ width: 1, height: 1 }).success).toBe(true);
    expect(resizeImageOptionsSchema.safeParse({ width: 100, height: 100 }).success).toBe(true);
    expect(resizeImageOptionsSchema.safeParse({ width: 0, height: 100 }).success).toBe(false);
    expect(resizeImageOptionsSchema.safeParse({ width: 20000, height: 100 }).success).toBe(false);
  });

  it("builds Lanczos args for fit, cover, and stretch modes", () => {
    const info = { format: "PNG", width: 400, height: 200, hasAlpha: true, frameCount: 1 };
    const fitArgs = buildResizeArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: info,
      targetFormat: "PNG",
      options: { width: 200, height: 200, fitMode: "fit", matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(fitArgs).toContain("Lanczos");
    expect(fitArgs).toContain("200x200");

    const coverArgs = buildResizeArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: info,
      targetFormat: "PNG",
      options: { width: 200, height: 200, fitMode: "cover", matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(coverArgs).toContain("none");
    expect(coverArgs).toContain("200x200^");
    expect(coverArgs).toContain("-extent");

    const stretchArgs = buildResizeArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: info,
      targetFormat: "PNG",
      options: { width: 200, height: 200, fitMode: "stretch", matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(stretchArgs).toContain("200x200!");
  });

  it("registers Resize image at /tools/resize-image as under-development", () => {
    expect(
      searchTools("resize image").some(
        (t) =>
          t.id === "image-resize-image" &&
          t.route === "/tools/resize-image" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
