import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  convertImage,
  getImageMagickVersion,
  inspectImage,
  runBinary,
} from "../../packages/media-engine/src/index";

describe("JPG Converter integration (synthetic fixtures)", () => {
  let tmpDir = "";
  let alphaPng = "";
  let bmpPath = "";
  let jpgPath = "";
  let hasMagick = false;

  beforeAll(async () => {
    const version = await getImageMagickVersion();
    hasMagick = version.available;
    if (!hasMagick) return;

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cot-jpg-conv-test-"));
    const magick = process.env.MAGICK_PATH ?? "magick";
    alphaPng = path.join(tmpDir, "alpha.png");
    bmpPath = path.join(tmpDir, "src.bmp");
    jpgPath = path.join(tmpDir, "src.jpg");

    await runBinary(magick, ["-size", "64x48", "xc:rgba(0,66,255,0.5)", alphaPng]);
    await runBinary(magick, ["-size", "64x48", "xc:#FA500F", bmpPath]);
    await runBinary(magick, ["-size", "64x48", "xc:#0042FF", jpgPath]);
  });

  afterAll(async () => {
    if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("converts PNG alpha -> JPG (with matte warning), BMP -> JPG, and JPG -> PNG", async () => {
    if (!hasMagick) return;

    const p2j = await convertImage({
      inputPath: alphaPng,
      outputDir: tmpDir,
      outputBaseName: "p2j",
      options: {
        targetFormat: "jpeg",
        quality: 85,
        frameIndex: 0,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(p2j.format).toBe("jpeg");
    expect(p2j.warnings.some((w) => /flattened/i.test(w))).toBe(true);
    expect((await inspectImage(p2j.outputPath)).format).toBe("JPEG");

    const b2j = await convertImage({
      inputPath: bmpPath,
      outputDir: tmpDir,
      outputBaseName: "b2j",
      options: {
        targetFormat: "jpeg",
        quality: 90,
        frameIndex: 0,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect((await inspectImage(b2j.outputPath)).format).toBe("JPEG");

    const j2p = await convertImage({
      inputPath: jpgPath,
      outputDir: tmpDir,
      outputBaseName: "j2p",
      options: {
        targetFormat: "png",
        quality: 90,
        frameIndex: 0,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect((await inspectImage(j2p.outputPath)).format).toBe("PNG");
  });
});
