import { describe, expect, it } from "vitest";
import {
  BRIGHTNESS_DEFAULT,
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  brightenImageOptionsSchema,
  CONTRAST_DEFAULT,
} from "../../packages/shared/src/index";
import { buildBrightenArgs } from "../../packages/media-engine/src/workflows/brighten-image";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Brighten image unit tests", () => {
  it("validates brightness and contrast bounds", () => {
    expect(
      brightenImageOptionsSchema.safeParse({
        brightness: BRIGHTNESS_DEFAULT,
        contrast: CONTRAST_DEFAULT,
      }).success,
    ).toBe(true);
    expect(brightenImageOptionsSchema.safeParse({ brightness: BRIGHTNESS_MIN }).success).toBe(true);
    expect(brightenImageOptionsSchema.safeParse({ brightness: BRIGHTNESS_MAX }).success).toBe(true);
    expect(brightenImageOptionsSchema.safeParse({ brightness: 80 }).success).toBe(false);
    expect(brightenImageOptionsSchema.safeParse({ contrast: -90 }).success).toBe(false);
  });

  it("omits -brightness-contrast when neutral (0, 0)", () => {
    const args = buildBrightenArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: { format: "PNG", width: 64, height: 64, hasAlpha: true, frameCount: 1 },
      targetFormat: "PNG",
      options: { brightness: 0, contrast: 0, matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(args).not.toContain("-brightness-contrast");
  });

  it("emits -brightness-contrast for positive and negative adjustments", () => {
    const args = buildBrightenArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: { format: "PNG", width: 64, height: 64, hasAlpha: true, frameCount: 1 },
      targetFormat: "PNG",
      options: { brightness: 20, contrast: -10, matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(args).toContain("-channel");
    expect(args).toContain("RGB");
    expect(args).toContain("-brightness-contrast");
    expect(args).toContain("20.0x-10.0");
    expect(args).toContain("+channel");
  });

  it("registers Brighten image at /tools/brighten-image as under-development", () => {
    expect(
      searchTools("brighten image").some(
        (t) =>
          t.id === "image-brighten-image" &&
          t.route === "/tools/brighten-image" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
