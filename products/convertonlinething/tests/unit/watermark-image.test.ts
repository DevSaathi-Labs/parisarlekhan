import { describe, expect, it } from "vitest";
import { watermarkImageOptionsSchema } from "../../packages/shared/src/index";
import {
  buildWatermarkArgs,
  hexToRgba,
  sanitizeWatermarkText,
} from "../../packages/media-engine/src/workflows/watermark-image";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Watermark image unit tests", () => {
  it("sanitizes malicious text escapes and rejects arbitrary fonts", () => {
    expect(sanitizeWatermarkText("@/etc/passwd")).toBe("/etc/passwd");
    expect(sanitizeWatermarkText("100% safe")).toBe("100%% safe");
    expect(hexToRgba("#0042FF", 0.5)).toBe("rgba(0,66,255,0.50)");

    expect(
      watermarkImageOptionsSchema.safeParse({ font: "/usr/share/fonts/evil.ttf" }).success,
    ).toBe(false);
    expect(watermarkImageOptionsSchema.safeParse({ opacity: 1.5 }).success).toBe(false);
    expect(watermarkImageOptionsSchema.safeParse({ type: "text", text: "Hello" }).success).toBe(
      true,
    );
  });

  it("builds safe text and logo composite args", () => {
    const info = { format: "PNG", width: 400, height: 300, hasAlpha: true, frameCount: 1 };
    const textArgs = buildWatermarkArgs({
      sourcePath: "/tmp/base.png",
      sourceInfo: info,
      targetFormat: "PNG",
      options: {
        type: "text",
        text: "Demo",
        font: "sans-serif",
        fontSizePercent: 5,
        textColor: "#FFFFFF",
        logoScalePercent: 20,
        opacity: 0.8,
        position: "bottom-right",
        marginPercent: 3,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(textArgs).toContain("SouthEast");
    expect(textArgs).toContain("-font");
    expect(textArgs).toContain("DejaVu-Sans");
    expect(textArgs).toContain("-annotate");

    const logoArgs = buildWatermarkArgs({
      sourcePath: "/tmp/base.png",
      sourceInfo: info,
      logoPath: "/tmp/logo.png",
      targetFormat: "PNG",
      options: {
        type: "logo",
        text: "",
        font: "sans-serif",
        fontSizePercent: 5,
        textColor: "#FFFFFF",
        logoScalePercent: 25,
        opacity: 0.5,
        position: "top-left",
        marginPercent: 2,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(logoArgs).toContain("NorthWest");
    expect(logoArgs).toContain("sRGB");
    expect(logoArgs).toContain("Dissolve");
    expect(logoArgs).toContain("-composite");
  });

  it("registers Watermark image at /tools/watermark-image as under-development", () => {
    expect(
      searchTools("watermark image").some(
        (t) =>
          t.id === "image-watermark-image" &&
          t.route === "/tools/watermark-image" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
