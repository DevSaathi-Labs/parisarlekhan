import { describe, expect, it } from "vitest";
import { convertImageOptionsSchema } from "../../packages/shared/src/index";
import { buildConvertImageArgs } from "../../packages/media-engine/src/workflows/convert-image";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Convert image unit tests", () => {
  it("validates target format, quality bounds, and frame index", () => {
    expect(convertImageOptionsSchema.safeParse({ targetFormat: "jpeg", quality: 85 }).success).toBe(
      true,
    );
    expect(convertImageOptionsSchema.safeParse({ targetFormat: "jpeg", quality: 5 }).success).toBe(
      false,
    );
    expect(convertImageOptionsSchema.safeParse({ targetFormat: "pdf" }).success).toBe(false);
  });

  it("flattens alpha when converting PNG to JPEG and selects requested frame", () => {
    const args = buildConvertImageArgs({
      sourcePath: "/tmp/anim.gif",
      sourceInfo: { format: "GIF", width: 64, height: 64, hasAlpha: true, frameCount: 4 },
      targetFormat: "JPEG",
      options: {
        targetFormat: "jpeg",
        quality: 88,
        frameIndex: 2,
        matteColor: "#0042FF",
        stripMetadata: false,
      },
    });
    expect(args[0]).toBe("/tmp/anim.gif[2]");
    expect(args).toContain("-background");
    expect(args).toContain("#0042FF");
    expect(args).toContain("remove");
    expect(args).toContain("88");
    expect(args).toContain("Plane");
    expect(args).toContain("4:2:0");

    const bmpArgs = buildConvertImageArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: { format: "PNG", width: 64, height: 64, hasAlpha: true, frameCount: 1 },
      targetFormat: "BMP",
      options: {
        targetFormat: "bmp",
        quality: 90,
        frameIndex: 0,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(bmpArgs).toContain("-type");
    expect(bmpArgs).toContain("TrueColor");
    expect(bmpArgs).toContain("remove");
  });

  it("registers JPG Converter at /tools/jpg-converter as under-development", () => {
    expect(
      searchTools("jpg converter").some(
        (t) =>
          t.id === "image-convert-jpg" &&
          t.route === "/tools/jpg-converter" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
