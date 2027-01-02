import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  BLUR_STRENGTH_DEFAULT,
  BLUR_STRENGTH_MAX,
  BLUR_STRENGTH_MIN,
} from "../../packages/shared/src/index";
import {
  blurImage,
  getImageMagickVersion,
  inspectImage,
  runBinary,
} from "../../packages/media-engine/src/index";

describe("Blur image integration (synthetic RGB, RGBA, grayscale fixtures)", () => {
  let tmpDir = "";
  let rgbPath = "";
  let rgbaPath = "";
  let grayPath = "";
  let hasMagick = false;

  beforeAll(async () => {
    const version = await getImageMagickVersion();
    hasMagick = version.available;
    if (!hasMagick) return;

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cot-blur-test-"));
    const magick = process.env.MAGICK_PATH ?? "magick";
    rgbPath = path.join(tmpDir, "rgb.jpg");
    rgbaPath = path.join(tmpDir, "rgba.png");
    grayPath = path.join(tmpDir, "gray.png");

    await runBinary(magick, [
      "-size",
      "80x60",
      "xc:#FFFFFF",
      "-fill",
      "#0042FF",
      "-draw",
      "rectangle 10,10 40,50",
      rgbPath,
    ]);
    await runBinary(magick, [
      "-size",
      "80x60",
      "xc:rgba(0,66,255,0.5)",
      rgbaPath,
    ]);
    await runBinary(magick, [
      "-size",
      "80x60",
      "xc:#808080",
      "-colorspace",
      "Gray",
      grayPath,
    ]);
  });

  afterAll(async () => {
    if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("blurs RGB, RGBA (preserving alpha), and grayscale images while preserving dimensions", async () => {
    if (!hasMagick) return;

    for (const strength of [BLUR_STRENGTH_MIN, BLUR_STRENGTH_DEFAULT, BLUR_STRENGTH_MAX]) {
      const rgbRes = await blurImage({
        inputPath: rgbPath,
        outputDir: tmpDir,
        outputBaseName: `rgb-${strength}`,
        options: { strength, matteColor: "#FFFFFF", stripMetadata: false },
      });
      expect(rgbRes.width).toBe(80);
      expect(rgbRes.height).toBe(60);
      const verified = await inspectImage(rgbRes.outputPath);
      expect(verified.width).toBe(80);
    }

    const rgbaRes = await blurImage({
      inputPath: rgbaPath,
      outputDir: tmpDir,
      outputBaseName: "rgba-out",
      options: { strength: BLUR_STRENGTH_DEFAULT, matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(rgbaRes.format).toBe("png");
    expect(rgbaRes.hasAlpha).toBe(true);

    const grayRes = await blurImage({
      inputPath: grayPath,
      outputDir: tmpDir,
      outputBaseName: "gray-out",
      options: { strength: BLUR_STRENGTH_DEFAULT, matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(grayRes.width).toBe(80);
    expect(grayRes.height).toBe(60);
  });

  it("rejects malformed image files cleanly", async () => {
    if (!hasMagick) return;
    const corrupt = path.join(tmpDir, "corrupt.png");
    await fs.writeFile(corrupt, "not a valid image");
    await expect(
      blurImage({
        inputPath: corrupt,
        outputDir: tmpDir,
        outputBaseName: "bad-out",
        options: { strength: BLUR_STRENGTH_DEFAULT, matteColor: "#FFFFFF", stripMetadata: false },
      }),
    ).rejects.toThrow();
  });
});
