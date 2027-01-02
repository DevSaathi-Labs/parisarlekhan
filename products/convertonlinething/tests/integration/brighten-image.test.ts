import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  brightenImage,
  getImageMagickVersion,
  inspectImage,
  runBinary,
} from "../../packages/media-engine/src/index";

describe("Brighten image integration (dark, midtone, bright synthetic fixtures)", () => {
  let tmpDir = "";
  let darkPath = "";
  let midPath = "";
  let brightPath = "";
  let hasMagick = false;

  beforeAll(async () => {
    const version = await getImageMagickVersion();
    hasMagick = version.available;
    if (!hasMagick) return;

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cot-brighten-test-"));
    const magick = process.env.MAGICK_PATH ?? "magick";
    darkPath = path.join(tmpDir, "dark.png");
    midPath = path.join(tmpDir, "mid.png");
    brightPath = path.join(tmpDir, "bright.png");

    await runBinary(magick, ["-size", "48x48", "xc:#202020", darkPath]);
    await runBinary(magick, ["-size", "48x48", "xc:#808080", midPath]);
    await runBinary(magick, ["-size", "48x48", "xc:#E0E0E0", brightPath]);
  });

  afterAll(async () => {
    if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("handles neutral, positive, and negative adjustments cleanly", async () => {
    if (!hasMagick) return;

    const neutral = await brightenImage({
      inputPath: midPath,
      outputDir: tmpDir,
      outputBaseName: "neutral",
      options: { brightness: 0, contrast: 0, matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect(neutral.width).toBe(48);
    expect(neutral.height).toBe(48);

    const pos = await brightenImage({
      inputPath: darkPath,
      outputDir: tmpDir,
      outputBaseName: "pos",
      options: { brightness: 25, contrast: 5, matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect((await inspectImage(pos.outputPath)).format).toBe("PNG");

    const neg = await brightenImage({
      inputPath: brightPath,
      outputDir: tmpDir,
      outputBaseName: "neg",
      options: { brightness: -20, contrast: 0, matteColor: "#FFFFFF", stripMetadata: false },
    });
    expect((await inspectImage(neg.outputPath)).format).toBe("PNG");
  });
});
