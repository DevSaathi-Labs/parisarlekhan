import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  compressImage,
  getImageMagickVersion,
  inspectImage,
  runBinary,
} from "../../packages/media-engine/src/index";

describe("Compress image integration (synthetic fixtures)", () => {
  let tmpDir = "";
  let srcPng = "";
  let srcGif = "";
  let hasMagick = false;

  beforeAll(async () => {
    const version = await getImageMagickVersion();
    hasMagick = version.available;
    if (!hasMagick) return;

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cot-compress-test-"));
    const magick = process.env.MAGICK_PATH ?? "magick";
    srcPng = path.join(tmpDir, "alpha.png");
    srcGif = path.join(tmpDir, "anim.gif");

    await runBinary(magick, ["-size", "120x80", "xc:rgba(0,66,255,0.6)", srcPng]);
    await runBinary(magick, [
      "-delay",
      "10",
      "-size",
      "32x32",
      "xc:#0042FF",
      "xc:#FA500F",
      "-loop",
      "0",
      srcGif,
    ]);
  });

  afterAll(async () => {
    if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("compresses PNG preserving alpha and GIF preserving animation frames", async () => {
    if (!hasMagick) return;

    const pngRes = await compressImage({
      inputPath: srcPng,
      outputDir: tmpDir,
      outputBaseName: "out-png",
      options: {
        outputFormat: "png",
        quality: 80,
        webpLossless: false,
        jpegChroma420: true,
        pngQuantize: false,
        pngColors: 256,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(pngRes.hasAlpha).toBe(true);
    expect(pngRes.outputSizeBytes).toBeGreaterThan(0);

    const gifRes = await compressImage({
      inputPath: srcGif,
      outputDir: tmpDir,
      outputBaseName: "out-gif",
      options: {
        outputFormat: "gif",
        quality: 80,
        webpLossless: false,
        jpegChroma420: true,
        pngQuantize: false,
        pngColors: 256,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect((await inspectImage(gifRes.outputPath)).frameCount).toBeGreaterThanOrEqual(2);
  });
});
