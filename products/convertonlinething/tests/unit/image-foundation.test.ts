import { describe, expect, it } from "vitest";
import {
  assertSafeLocalImagePath,
  formatSupportsAlpha,
  IMAGE_FORMAT_META,
  IMAGE_RESOURCE_LIMITS,
  imageMetadataPolicySchema,
} from "../../packages/shared/src/index";
import {
  buildImageMetadataPolicyArgs,
  requiresAlphaFlattening,
} from "../../packages/media-engine/src/imagemagick/metadata-policy";

describe("image foundation shared limits, metadata & policy", () => {
  it("defines sane central resource limits and format caveats", () => {
    expect(IMAGE_RESOURCE_LIMITS.maxPixels).toBe(128_000_000);
    expect(IMAGE_RESOURCE_LIMITS.maxDimension).toBe(12_000);
    expect(IMAGE_FORMAT_META.JPEG.supportsAlpha).toBe(false);
    expect(IMAGE_FORMAT_META.PNG.supportsAlpha).toBe(true);
    expect(IMAGE_FORMAT_META.TIFF.supportsMultiPage).toBe(true);
  });

  it("rejects URLs, protocol handlers, and null bytes", () => {
    expect(() => assertSafeLocalImagePath("http://example.com/a.png")).toThrow();
    expect(() => assertSafeLocalImagePath("https://example.com/a.png")).toThrow();
    expect(() => assertSafeLocalImagePath("mvg:evil.mvg")).toThrow();
    expect(() => assertSafeLocalImagePath("svg:evil.svg")).toThrow();
    expect(() => assertSafeLocalImagePath("label:hello")).toThrow();
    expect(() => assertSafeLocalImagePath("file:///etc/passwd")).toThrow();
    expect(() => assertSafeLocalImagePath("good.png\0.jpg")).toThrow();
    expect(() => assertSafeLocalImagePath("/tmp/jobs/abc/input.png")).not.toThrow();
  });

  it("detects alpha support and avoids silently dropping transparency", () => {
    expect(formatSupportsAlpha("PNG")).toBe(true);
    expect(formatSupportsAlpha("WEBP")).toBe(true);
    expect(formatSupportsAlpha("JPEG")).toBe(false);
    expect(formatSupportsAlpha("BMP")).toBe(false);
    expect(requiresAlphaFlattening("JPEG", true)).toBe(true);
    expect(requiresAlphaFlattening("PNG", true)).toBe(false);
    expect(requiresAlphaFlattening("JPEG", false)).toBe(false);
  });

  it("builds explicit metadata, orientation, ICC and flattening args", () => {
    const policy = imageMetadataPolicySchema.parse({
      orientation: "auto-orient",
      colorProfile: "preserve",
      metadata: "strip",
      alpha: "preserve",
      matteColor: "#FFFFFF",
    });

    const jpegArgs = buildImageMetadataPolicyArgs(policy, "JPEG", true);
    expect(jpegArgs).toContain("-auto-orient");
    expect(jpegArgs).toContain("+profile");
    expect(jpegArgs).toContain("-background");
    expect(jpegArgs).toContain("#FFFFFF");
    expect(jpegArgs).toContain("remove");

    const pngArgs = buildImageMetadataPolicyArgs(policy, "PNG", true);
    expect(pngArgs).not.toContain("remove");
  });
});
