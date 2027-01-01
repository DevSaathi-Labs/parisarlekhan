import { describe, expect, it } from "vitest";
import { rotateImageOptionsSchema } from "../../packages/shared/src/index";
import {
  buildRotateArgs,
  isQuarterTurn,
} from "../../packages/media-engine/src/workflows/rotate-image";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Rotate image unit tests", () => {
  it("identifies quarter turns accurately", () => {
    expect(isQuarterTurn(0)).toBe(true);
    expect(isQuarterTurn(90)).toBe(true);
    expect(isQuarterTurn(-90)).toBe(true);
    expect(isQuarterTurn(180)).toBe(true);
    expect(isQuarterTurn(270)).toBe(true);
    expect(isQuarterTurn(45)).toBe(false);
    expect(isQuarterTurn(12.5)).toBe(false);
  });

  it("validates angle bounds via Zod", () => {
    expect(rotateImageOptionsSchema.safeParse({ angle: 90 }).success).toBe(true);
    expect(rotateImageOptionsSchema.safeParse({ angle: -45, flipHorizontal: true }).success).toBe(
      true,
    );
    expect(rotateImageOptionsSchema.safeParse({ angle: 400 }).success).toBe(false);
  });

  it("emits -auto-orient, -flop, -flip, -rotate, +repage and resets -orient TopLeft", () => {
    const args = buildRotateArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: { format: "PNG", width: 100, height: 60, hasAlpha: true, frameCount: 1 },
      targetFormat: "PNG",
      options: {
        angle: 45,
        flipHorizontal: true,
        flipVertical: true,
        transparentBackground: true,
        backgroundColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(args).toContain("-auto-orient");
    expect(args).toContain("-flop");
    expect(args).toContain("-flip");
    expect(args).toContain("none");
    expect(args).toContain("-rotate");
    expect(args).toContain("+repage");
    expect(args).toContain("TopLeft");

    const fullTurnArgs = buildRotateArgs({
      sourcePath: "/tmp/in.png",
      sourceInfo: { format: "PNG", width: 100, height: 60, hasAlpha: true, frameCount: 1 },
      targetFormat: "PNG",
      options: {
        angle: 360,
        flipHorizontal: false,
        flipVertical: false,
        transparentBackground: true,
        backgroundColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(fullTurnArgs).not.toContain("-rotate");
  });

  it("registers Rotate image at /tools/rotate-image as under-development", () => {
    expect(
      searchTools("rotate image").some(
        (t) =>
          t.id === "image-rotate-image" &&
          t.route === "/tools/rotate-image" &&
          t.status === "under-development",
      ),
    ).toBe(true);
  });
});
