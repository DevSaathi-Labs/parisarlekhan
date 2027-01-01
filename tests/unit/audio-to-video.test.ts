import { describe, expect, it } from "vitest";
import { audioToVideoOptionsSchema } from "../../packages/shared/src/index";
import { buildAudioToVideoArgs } from "../../packages/media-engine/src/index";
import { searchTools } from "../../packages/tool-catalog/src/tools";

describe("Audio to video unit tests", () => {
  it("validates visualizer style, colors, aspect ratio and fps", () => {
    expect(
      audioToVideoOptionsSchema.safeParse({
        style: "waveform",
        aspectRatio: "16:9",
        resolution: "720p",
        backgroundColor: "#000000",
        accentColor: "#FA500F",
        fps: 30,
      }).success,
    ).toBe(true);
    expect(audioToVideoOptionsSchema.safeParse({ fps: 99 }).success).toBe(false);
  });

  it("builds real FFmpeg showwaves, showfreqs, and showspectrum filters", () => {
    const wave = buildAudioToVideoArgs({
      audioPath: "/tmp/in.mp3",
      outputPath: "/tmp/out.mp4",
      options: {
        style: "waveform",
        aspectRatio: "16:9",
        resolution: "720p",
        backgroundColor: "#000000",
        accentColor: "#FA500F",
        fps: 30,
      },
    });
    expect(wave.join(" ")).toContain("showwaves=");
    expect(wave).toContain("-shortest");
    expect(wave).toContain("+faststart");

    const bars = buildAudioToVideoArgs({
      audioPath: "/tmp/in.mp3",
      outputPath: "/tmp/out.mp4",
      options: {
        style: "bars",
        aspectRatio: "1:1",
        resolution: "720p",
        backgroundColor: "#000000",
        accentColor: "#0042FF",
        fps: 30,
      },
    });
    expect(bars.join(" ")).toContain("showfreqs=");

    const spec = buildAudioToVideoArgs({
      audioPath: "/tmp/in.mp3",
      outputPath: "/tmp/out.mp4",
      options: {
        style: "spectrum",
        aspectRatio: "9:16",
        resolution: "720p",
        backgroundColor: "#000000",
        accentColor: "#DE7356",
        fps: 30,
      },
    });
    expect(spec.join(" ")).toContain("showspectrum=");
  });

  it("registers Audio to video at /tools/audio-to-video", () => {
    expect(
      searchTools("audio to video", "audio").some(
        (t) => t.id === "audio-audio-to-video" && t.route === "/tools/audio-to-video",
      ),
    ).toBe(true);
  });
});
