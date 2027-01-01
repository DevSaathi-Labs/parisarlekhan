import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  getImageMagickVersion,
  inspectImage,
  runBinary,
  watermarkImage,
} from "../../packages/media-engine/src/index";

describe("Watermark image integration (synthetic fixtures)", () => {
  let tmpDir = "";
  let basePng = "";
  let logoPng = "";
  let hasMagick = false;

  beforeAll(async () => {
    const version = await getImageMagickVersion();
    hasMagick = version.available;
    if (!hasMagick) return;

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cot-watermark-test-"));
    const magick = process.env.MAGICK_PATH ?? "magick";
    basePng = path.join(tmpDir, "base.png");
    logoPng = path.join(tmpDir, "logo.png");
    await runBinary(magick, ["-size", "240x160", "xc:#0042FF", basePng]);
    await runBinary(magick, ["-size", "60x40", "xc:rgba(250,80,15,0.8)", logoPng]);
  });

  afterAll(async () => {
    if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("applies text and transparent logo watermarks preserving base dimensions", async () => {
    if (!hasMagick) return;

    const textRes = await watermarkImage({
      inputPath: basePng,
      outputDir: tmpDir,
      outputBaseName: "text-wm",
      options: {
        type: "text",
        text: "convertonlinething",
        font: "sans-serif",
        fontSizePercent: 8,
        textColor: "#FFFFFF",
        logoScalePercent: 20,
        opacity: 0.8,
        position: "bottom-right",
        marginPercent: 4,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(textRes.width).toBe(240);
    expect(textRes.height).toBe(160);
    expect((await inspectImage(textRes.outputPath)).format).toBe("PNG");

    const logoRes = await watermarkImage({
      inputPath: basePng,
      logoPath: logoPng,
      outputDir: tmpDir,
      outputBaseName: "logo-wm",
      options: {
        type: "logo",
        text: "",
        font: "sans-serif",
        fontSizePercent: 5,
        textColor: "#FFFFFF",
        logoScalePercent: 25,
        opacity: 0.7,
        position: "top-left",
        marginPercent: 4,
        matteColor: "#FFFFFF",
        stripMetadata: false,
      },
    });
    expect(logoRes.width).toBe(240);
    expect(logoRes.height).toBe(160);
  });
});
