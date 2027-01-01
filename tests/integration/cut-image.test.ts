import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  cutImage,
  getImageMagickVersion,
  inspectImage,
  runBinary,
} from "../../packages/media-engine/src/index";

describe("Cut image integration (synthetic fixtures)", () => {
  let tmpDir = "";
  let srcPng = "";
  let hasMagick = false;

  beforeAll(async () => {
    const version = await getImageMagickVersion();
    hasMagick = version.available;
    if (!hasMagick) return;

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cot-cut-test-"));
    const magick = process.env.MAGICK_PATH ?? "magick";
    srcPng = path.join(tmpDir, "grid.png");
    await runBinary(magick, ["-size", "200x150", "xc:rgba(0,66,255,0.5)", srcPng]);
  });

  afterAll(async () => {
    if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("performs center crop, edge crop, preserves alpha, and rejects out-of-bounds", async () => {
    if (!hasMagick) return;

    const center = await cutImage({
      inputPath: srcPng,
      outputDir: tmpDir,
      outputBaseName: "center",
      options: { x: 50, y: 25, width: 100, height: 100, matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(center.width).toBe(100);
    expect(center.height).toBe(100);
    expect(center.hasAlpha).toBe(true);
    expect((await inspectImage(center.outputPath)).width).toBe(100);

    const edge = await cutImage({
      inputPath: srcPng,
      outputDir: tmpDir,
      outputBaseName: "edge",
      options: { x: 150, y: 100, width: 50, height: 50, matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(edge.width).toBe(50);
    expect(edge.height).toBe(50);

    await expect(
      cutImage({
        inputPath: srcPng,
        outputDir: tmpDir,
        outputBaseName: "oob",
        options: { x: 180, y: 120, width: 50, height: 50, matteColor: "#FFFFFF", stripMetadata: false },
      }),
    ).rejects.toThrow(/bounds/i);
  });
});
