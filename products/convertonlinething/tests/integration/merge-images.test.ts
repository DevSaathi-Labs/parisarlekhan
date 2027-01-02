import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  getImageMagickVersion,
  inspectImage,
  mergeImages,
  runBinary,
} from "../../packages/media-engine/src/index";

describe("Merge images integration (synthetic fixtures)", () => {
  let tmpDir = "";
  let p1 = "";
  let p2 = "";
  let p3 = "";
  let hasMagick = false;

  beforeAll(async () => {
    const version = await getImageMagickVersion();
    hasMagick = version.available;
    if (!hasMagick) return;

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cot-merge-test-"));
    const magick = process.env.MAGICK_PATH ?? "magick";
    p1 = path.join(tmpDir, "1.png");
    p2 = path.join(tmpDir, "2.jpg");
    p3 = path.join(tmpDir, "3.png");
    await runBinary(magick, ["-size", "60x40", "xc:#0042FF", p1]);
    await runBinary(magick, ["-size", "40x50", "xc:#FA500F", p2]);
    await runBinary(magick, ["-size", "50x50", "xc:rgba(0,0,0,0.5)", p3]);
  });

  afterAll(async () => {
    if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("merges mixed formats into horizontal strip and incomplete 2-column grid", async () => {
    if (!hasMagick) return;

    const h = await mergeImages({
      imagePaths: [p1, p2],
      outputDir: tmpDir,
      outputBaseName: "horiz",
      options: {
        layout: "horizontal",
        gapPx: 10,
        paddingPx: 5,
        backgroundColor: "#FFFFFF",
        transparentBackground: false,
        outputFormat: "png",
        stripMetadata: false,
      },
    });
    expect(h.width).toBe(60 + 10 + 60 + 10);
    expect(h.height).toBe(50 + 10);
    expect((await inspectImage(h.outputPath)).format).toBe("PNG");

    const g = await mergeImages({
      imagePaths: [p1, p2, p3],
      outputDir: tmpDir,
      outputBaseName: "grid",
      options: {
        layout: "grid",
        columns: 2,
        gapPx: 4,
        paddingPx: 4,
        backgroundColor: "#FFFFFF",
        transparentBackground: false,
        outputFormat: "png",
        stripMetadata: false,
      },
    });
    expect(g.width).toBeGreaterThan(100);
    expect(g.height).toBeGreaterThan(80);
  });
});
