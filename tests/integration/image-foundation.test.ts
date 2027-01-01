import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  detectImageFormatCapabilities,
  getImageMagickVersion,
  inspectImage,
  runBinary,
  runMagickAtomic,
} from "../../packages/media-engine/src/index";

describe("ImageMagick foundation integration (synthetic fixtures)", () => {
  let tmpDir = "";
  let hasMagick = false;

  beforeAll(async () => {
    const version = await getImageMagickVersion();
    hasMagick = version.available;
    if (!hasMagick) return;
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cot-img-foundation-"));
  });

  afterAll(async () => {
    if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("detects version and core format capability map", async () => {
    if (!hasMagick) return;
    const report = await detectImageFormatCapabilities();
    expect(report.available).toBe(true);
    expect(report.version).toBeTruthy();
    expect(report.formats.PNG.canRead).toBe(true);
    expect(report.formats.PNG.canWrite).toBe(true);
    expect(report.formats.JPEG.canRead).toBe(true);
    expect(report.formats.JPEG.canWrite).toBe(true);
  });

  it("inspects synthetic PNG (alpha), JPEG, BMP, and animated GIF", async () => {
    if (!hasMagick) return;
    const magick = process.env.MAGICK_PATH ?? "magick";

    const pngPath = path.join(tmpDir, "alpha.png");
    const jpgPath = path.join(tmpDir, "solid.jpg");
    const bmpPath = path.join(tmpDir, "solid.bmp");
    const gifPath = path.join(tmpDir, "anim.gif");

    await runBinary(magick, ["-size", "64x48", "xc:rgba(0,66,255,0.5)", pngPath]);
    await runBinary(magick, ["-size", "64x48", "xc:#0042FF", jpgPath]);
    await runBinary(magick, ["-size", "64x48", "xc:#FA500F", bmpPath]);
    await runBinary(magick, [
      "-delay",
      "10",
      "-size",
      "32x32",
      "xc:#0042FF",
      "xc:#FA500F",
      "-loop",
      "0",
      gifPath,
    ]);

    const pngInfo = await inspectImage(pngPath);
    expect(pngInfo.format).toBe("PNG");
    expect(pngInfo.width).toBe(64);
    expect(pngInfo.height).toBe(48);
    expect(pngInfo.pixelCount).toBe(64 * 48);
    expect(pngInfo.hasAlpha).toBe(true);

    const jpgInfo = await inspectImage(jpgPath);
    expect(jpgInfo.format).toBe("JPEG");
    expect(jpgInfo.hasAlpha).toBe(false);

    const bmpInfo = await inspectImage(bmpPath);
    expect(bmpInfo.format).toBe("BMP");

    const gifInfo = await inspectImage(gifPath);
    expect(gifInfo.format).toBe("GIF");
    expect(gifInfo.frameCount).toBeGreaterThanOrEqual(2);
  });

  it("writes atomically and rejects malformed files cleanly", async () => {
    if (!hasMagick) return;
    const magick = process.env.MAGICK_PATH ?? "magick";
    const src = path.join(tmpDir, "src-atomic.png");
    const tempOut = path.join(tmpDir, "tmp-out.jpg");
    const finalOut = path.join(tmpDir, "final-out.jpg");
    const corrupt = path.join(tmpDir, "corrupt.png");

    await runBinary(magick, ["-size", "32x32", "xc:#0042FF", src]);
    await fs.writeFile(corrupt, "not a real image");

    const info = await runMagickAtomic([src], tempOut, finalOut, {
      expectedFormat: "JPEG",
    });
    expect(info.format).toBe("JPEG");

    await expect(inspectImage(corrupt)).rejects.toThrow();
  });
});
