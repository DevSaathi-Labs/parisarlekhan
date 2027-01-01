import { describe, expect, it } from "vitest";
import {
  changeGifSpeedOptionsSchema,
  GIF_MIN_DELAY_CS,
  scaleGifDelayCs,
} from "../../packages/shared/src/index";
import { buildChangeGifSpeedArgs } from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Change GIF speed unit tests", () => {
  it("validates speed presets and bounds (0.25x–3x)", () => {
    expect(changeGifSpeedOptionsSchema.safeParse({ speed: 0.25 }).success).toBe(true);
    expect(changeGifSpeedOptionsSchema.safeParse({ speed: 3 }).success).toBe(true);
    expect(changeGifSpeedOptionsSchema.safeParse({ speed: 0.1 }).success).toBe(false);
    expect(changeGifSpeedOptionsSchema.safeParse({ speed: 10 }).success).toBe(false);
  });

  it("scales delays in centiseconds with minimum clamp for browser compatibility", () => {
    expect(scaleGifDelayCs(10, 2)).toBe(5);
    expect(scaleGifDelayCs(10, 0.5)).toBe(20);
    expect(scaleGifDelayCs(2, 3)).toBe(GIF_MIN_DELAY_CS);
  });

  it("builds uniform and per-frame ImageMagick delay args preserving order", () => {
    const uniformArgs = buildChangeGifSpeedArgs({
      gifPath: "/tmp/a.gif",
      frameDelaysCs: [10, 10, 10],
      options: { speed: 2, loopMode: "preserve" },
    });
    expect(uniformArgs).toContain("-coalesce");
    expect(uniformArgs).toContain("-set");
    expect(uniformArgs).toContain("5");

    const variableArgs = buildChangeGifSpeedArgs({
      gifPath: "/tmp/b.gif",
      frameDelaysCs: [10, 20, 30],
      options: { speed: 2, loopMode: "forever" },
    });
    expect(variableArgs).toContain("-clone");
    expect(variableArgs).toContain("-delete");
    expect(variableArgs).toContain("0-2");
    expect(variableArgs).toContain("-loop");
    expect(variableArgs).toContain("0");
  });

  it("registers Change GIF speed at /tools/change-gif-speed as under-development", () => {
    expect(
      searchTools("change gif speed").some(
        (t) =>
          t.id === "image-change-gif-speed" &&
          t.route === "/tools/change-gif-speed" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
