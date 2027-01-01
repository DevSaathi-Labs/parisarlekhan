import { describe, expect, it } from "vitest";
import { repairM4aOptionsSchema } from "../../packages/shared/src/index";
import {
  buildReencodeM4aArgs,
  buildRemuxM4aArgs,
} from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Repair M4A unit tests", () => {
  it("validates options via Zod", () => {
    expect(repairM4aOptionsSchema.safeParse({ allowReencode: true }).success).toBe(true);
    expect(repairM4aOptionsSchema.safeParse({ allowReencode: false }).success).toBe(true);
  });

  it("builds lossless remux and fallback error-tolerant re-encode args", () => {
    const remux = buildRemuxM4aArgs("/tmp/bad.m4a", "/tmp/out.m4a");
    expect(remux).toContain("-c:a");
    expect(remux).toContain("copy");
    expect(remux).toContain("+faststart");

    const reencode = buildReencodeM4aArgs("/tmp/bad.m4a", "/tmp/out.m4a");
    expect(reencode).toContain("-err_detect");
    expect(reencode).toContain("ignore_err");
    expect(reencode).toContain("aac");
    expect(reencode).toContain("+faststart");
  });

  it("registers Repair M4A at /tools/repair-m4a", () => {
    expect(
      searchTools("repair m4a", "audio").some(
        (t) => t.id === "audio-repair-m4a" && t.route === "/tools/repair-m4a",
      ),
    ).toBe(true);
  });
});
