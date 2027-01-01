import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  getImageMagickVersion,
  inspectImage,
  resizeImage,
  runBinary,
} from "../../packages/media-engine/src/index";

describe("Resize image integration (synthetic fixtures)", () => {
  let tmpDir = "";
  let srcPng = "";
  let hasMagick = false;

  beforeAll(async () => {
    const version = await getImageMagickVersion();
    hasMagick = version.available;
    if (!hasMagick) return;

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cot-resize-test-"));
    const magick = process.env.MAGICK_PATH ?? "magick";
    srcPng = path.join(tmpDir, "wide.png");
    await runBinary(magick, ["-size", "200x100", "xc:rgba(0,66,255,0.5)", srcPng]);
  });

  afterAll(async () => {
    if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("resizes using fit and cover modes while preserving alpha", async () => {
    if (!hasMagick) return;

    const fit = await resizeImage({
      inputPath: srcPng,
      outputDir: tmpDir,
      outputBaseName: "fit",
      options: { width: 100, height: 100, fitMode: "fit", matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(fit.width).toBe(100);
    expect(fit.height).toBe(50);
    expect(fit.hasAlpha).toBe(true);

    const cover = await resizeImage({
      inputPath: srcPng,
      outputDir: tmpDir,
      outputBaseName: "cover",
      options: { width: 80, height: 80, fitMode: "cover", matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(cover.width).toBe(80);
    expect(cover.height).toBe(80);
    expect((await inspectImage(cover.outputPath)).width).toBe(80);
  });
});
