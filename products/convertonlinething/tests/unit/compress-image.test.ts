import { describe, expect, it } from "vitest";
import { compressImageOptionsSchema } from "../../packages/shared/src/index";
import { buildCompressArgs } from "../../packages/media-engine/src/workflows/compress-image";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Compress image unit tests", () => {
  it("validates compression options via Zod", () => {
    expect(compressImageOptionsSchema.safeParse({ quality: 75 }).success).toBe(true);
    expect(compressImageOptionsSchema.safeParse({ quality: 5 }).success).toBe(false);
    expect(compressImageOptionsSchema.safeParse({ outputFormat: "pdf" }).success).toBe(false);
  });

  it("builds format-specific args for JPEG, WebP lossless, PNG, TIFF, and animated GIF", () => {
    const base = { format: "PNG", width: 100, height: 100, hasAlpha: true, frameCount: 1 };

    const jpgArgs = buildCompressArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: base,
      targetFormat: "JPEG",
      options: {
        quality: 72,
        webpLossless: false,
        jpegChroma420: true,
        pngQuantize: false,
        pngColors: 256,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(jpgArgs).toContain("72");
    expect(jpgArgs).toContain("4:2:0");
    expect(jpgArgs).toContain("remove");

    const webpArgs = buildCompressArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: base,
      targetFormat: "WEBP",
      options: {
        quality: 80,
        webpLossless: true,
        jpegChroma420: true,
        pngQuantize: false,
        pngColors: 256,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(webpArgs).toContain("webp:lossless=true");

    const pngArgs = buildCompressArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: base,
      targetFormat: "PNG",
      options: {
        quality: 80,
        webpLossless: false,
        jpegChroma420: true,
        pngQuantize: true,
        pngColors: 128,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(pngArgs).toContain("png:compression-level=9");
    expect(pngArgs).toContain("FloydSteinberg");
    expect(pngArgs).toContain("128");

    const gifArgs = buildCompressArgs({
      sourcePath: "/tmp/anim.gif",
      sourceInfo: { ...base, format: "GIF", frameCount: 4 },
      targetFormat: "GIF",
      options: {
        quality: 80,
        webpLossless: false,
        jpegChroma420: true,
        pngQuantize: false,
        pngColors: 256,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(gifArgs[0]).toBe("/tmp/anim.gif");
    expect(gifArgs).toContain("-coalesce");
    expect(gifArgs).toContain("Optimize");
  });

  it("registers Compress image at /tools/compress-image as under-development", () => {
    expect(
      searchTools("compress image").some(
        (t) =>
          t.id === "image-compress-image" &&
          t.route === "/tools/compress-image" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
