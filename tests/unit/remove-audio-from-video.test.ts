import { describe, expect, it } from "vitest";
import { removeAudioFromVideoOptionsSchema } from "../../packages/shared/src/index";
import { buildRemoveAudioFromVideoArgs } from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Remove audio from video unit tests", () => {
  it("validates options via Zod", () => {
    expect(removeAudioFromVideoOptionsSchema.safeParse({ outputFormat: "mp4" }).success).toBe(true);
    expect(removeAudioFromVideoOptionsSchema.safeParse({ outputFormat: "webm" }).success).toBe(true);
    expect(removeAudioFromVideoOptionsSchema.safeParse({ outputFormat: "avi" }).success).toBe(false);
  });

  it("builds lossless video stream-copy args with -an", () => {
    const args = buildRemoveAudioFromVideoArgs("/tmp/in.mp4", "/tmp/out.mp4", {
      outputFormat: "mp4",
    });
    expect(args).toContain("-c:v");
    expect(args).toContain("copy");
    expect(args).toContain("-an");
    expect(args).toContain("+faststart");
  });

  it("registers Remove audio from video at /tools/remove-audio-from-video", () => {
    expect(
      searchTools("remove audio from video", "audio").some(
        (t) =>
          t.id === "audio-remove-audio-from-video" &&
          t.route === "/tools/remove-audio-from-video",
      ),
    ).toBe(true);
  });
});
