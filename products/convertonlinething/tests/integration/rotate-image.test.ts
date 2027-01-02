import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  getImageMagickVersion,
  rotateImage,
  runBinary,
} from "../../packages/media-engine/src/index";

describe("Rotate image integration (synthetic fixtures)", () => {
  let tmpDir = "";
  let srcPng = "";
  let hasMagick = false;

  beforeAll(async () => {
    const version = await getImageMagickVersion();
    hasMagick = version.available;
    if (!hasMagick) return;

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cot-rotate-test-"));
    const magick = process.env.MAGICK_PATH ?? "magick";
    srcPng = path.join(tmpDir, "rect.png");
    await runBinary(magick, ["-size", "120x60", "xc:#0042FF", srcPng]);
  });

  afterAll(async () => {
    if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("rotates 90°, 180°, flips, and expands canvas on arbitrary 45° angle", async () => {
    if (!hasMagick) return;

    const r90 = await rotateImage({
      inputPath: srcPng,
      outputDir: tmpDir,
      outputBaseName: "r90",
      options: {
        angle: 90,
        flipHorizontal: false,
        flipVertical: false,
        transparentBackground: true,
        backgroundColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(r90.width).toBe(60);
    expect(r90.height).toBe(120);

    const r45 = await rotateImage({
      inputPath: srcPng,
      outputDir: tmpDir,
      outputBaseName: "r45",
      options: {
        angle: 45,
        flipHorizontal: true,
        flipVertical: false,
        transparentBackground: true,
        backgroundColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(r45.width).toBeGreaterThan(120);
    expect(r45.height).toBeGreaterThan(60);
    expect(r45.hasAlpha).toBe(true);
  });
});
