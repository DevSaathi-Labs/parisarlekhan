import { describe, expect, it } from "vitest";
import { mergeImagesOptionsSchema } from "../../packages/shared/src/index";
import {
  buildMergeArgs,
  calculateMergeLayout,
} from "../../packages/media-engine/src/workflows/merge-images";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Merge images unit tests", () => {
  it("calculates horizontal, vertical, and grid layout dimensions accurately", () => {
    const sizes = [
      { width: 100, height: 80 },
      { width: 120, height: 60 },
      { width: 100, height: 80 },
    ];

    const h = calculateMergeLayout(sizes, { layout: "horizontal", gapPx: 10, paddingPx: 5 });
    expect(h.rows).toBe(1);
    expect(h.cols).toBe(3);
    expect(h.estimatedWidth).toBe(3 * 120 + 2 * 10 + 10);
    expect(h.estimatedHeight).toBe(80 + 10);

    const v = calculateMergeLayout(sizes, { layout: "vertical", gapPx: 10, paddingPx: 5 });
    expect(v.rows).toBe(3);
    expect(v.cols).toBe(1);
    expect(v.estimatedHeight).toBe(3 * 80 + 2 * 10 + 10);

    const g = calculateMergeLayout(sizes, { layout: "grid", columns: 2, gapPx: 8, paddingPx: 4 });
    expect(g.rows).toBe(2);
    expect(g.cols).toBe(2);
  });

  it("validates options and builds append args preserving order", () => {
    expect(mergeImagesOptionsSchema.safeParse({ layout: "grid", columns: 3 }).success).toBe(true);
    expect(mergeImagesOptionsSchema.safeParse({ layout: "grid", columns: 10 }).success).toBe(false);

    const plan = calculateMergeLayout(
      [
        { width: 50, height: 50 },
        { width: 50, height: 50 },
      ],
      { layout: "horizontal", gapPx: 4, paddingPx: 2 },
    );
    const args = buildMergeArgs({
      imagePaths: ["/tmp/1.png", "/tmp/2.png"],
      plan,
      targetFormat: "PNG",
      options: {
        layout: "horizontal",
        gapPx: 4,
        paddingPx: 2,
        backgroundColor: "#FFFFFF",
        transparentBackground: false,
        outputFormat: "png",
        stripMetadata: false,
      },
    });
    expect(args).toContain("sRGB");
    expect(args).toContain("+append");
    expect(args).toContain("-append");
    expect(args).toContain("-border");

    const jpgArgs = buildMergeArgs({
      imagePaths: ["/tmp/1.png", "/tmp/2.png"],
      plan,
      targetFormat: "JPEG",
      options: {
        layout: "horizontal",
        gapPx: 4,
        paddingPx: 2,
        backgroundColor: "#0042FF",
        transparentBackground: false,
        outputFormat: "jpeg",
        stripMetadata: false,
      },
    });
    expect(jpgArgs).toContain("remove");
    expect(jpgArgs).toContain("off");
  });

  it("registers Merge images at /tools/merge-images as under-development", () => {
    expect(
      searchTools("merge images").some(
        (t) =>
          t.id === "image-merge-images" &&
          t.route === "/tools/merge-images" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
