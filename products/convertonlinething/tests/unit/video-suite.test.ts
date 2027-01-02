import { describe, expect, it } from "vitest";
import {
  VIDEO_EDIT_OPERATIONS,
  videoEditOptionsSchema,
} from "../../packages/shared/src/index";
import { buildVideoEditArgs } from "../../packages/media-engine/src/index";
import { getToolsByCategory } from "../../packages/tool-catalog/src/tools";

describe("Complete Video Suite (19 Edit Tools + 8 Format Converters)", () => {
  it("gives every video tool in the catalog a dedicated route with zero anchor-only placeholders", () => {
    const videoTools = getToolsByCategory("video");
    expect(videoTools.length).toBe(28);
    for (const tool of videoTools) {
      expect(tool.route.startsWith("/tools/")).toBe(true);
      expect(tool.route).not.toContain("#");
    }
  });

  it("builds valid shell-free FFmpeg arg arrays for all 19 video edit operations", () => {
    for (const op of VIDEO_EDIT_OPERATIONS) {
      const parsed = videoEditOptionsSchema.safeParse({ operation: op });
      expect(parsed.success).toBe(true);
      if (!parsed.success) continue;

      const args = buildVideoEditArgs({
        videoPaths: ["/tmp/a.mp4", "/tmp/b.mp4"],
        audioPath: "/tmp/track.mp3",
        imagePath: "/tmp/logo.png",
        outputPath: "/tmp/out.mp4",
        options: parsed.data,
        hasAudio: true,
        firstDurationSeconds: 10,
      });

      expect(Array.isArray(args)).toBe(true);
      expect(args[args.length - 1]).toBe("/tmp/out.mp4");
    }
  });

  it("rejects invalid cut-video ranges where endSeconds <= startSeconds", () => {
    expect(() =>
      buildVideoEditArgs({
        videoPaths: ["/tmp/a.mp4"],
        outputPath: "/tmp/out.mp4",
        hasAudio: true,
        options: videoEditOptionsSchema.parse({
          operation: "cut-video",
          startSeconds: 5,
          endSeconds: 2,
        }),
      }),
    ).toThrow(/greater than start time/i);
  });
});
