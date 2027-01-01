import { describe, expect, it } from "vitest";
import { TOOLS } from "../../packages/tool-catalog/src/tools";
import { sanitizeFilename } from "../../packages/shared/src/index";
import {
  audioToVideoOptionsSchema,
  changeAudioSpeedOptionsSchema,
  compressAudioOptionsSchema,
  cutAudioOptionsSchema,
  increaseVolumeOptionsSchema,
  mergeAudioOptionsSchema,
  mixAudioOptionsSchema,
  removeNoiseOptionsSchema,
  repairM4aOptionsSchema,
} from "../../packages/shared/src/constants/image-formats";
import {
  buildAudioToVideoArgs,
  buildChangeAudioSpeedArgs,
  buildCompressAudioArgs,
  buildCutAudioArgs,
  buildIncreaseVolumeArgs,
  buildMergeAudioArgs,
  buildMixAudioArgs,
  buildReencodeM4aArgs,
  buildRemoveNoiseArgs,
  buildRemuxM4aArgs,
  redactTempPaths,
} from "../../packages/media-engine/src/index";
import { verifyFileSignature } from "../../apps/processor/src/services/upload";

const EXPECTED_15_AUDIO_TOOL_IDS = [
  "add-image-to-mp3",
  "audio-converter",
  "audio-extract-audio-from-video",
  "audio-add-transition",
  "audio-audio-to-video",
  "audio-change-speed",
  "audio-compress-audio",
  "audio-cut-audio",
  "audio-increase-volume",
  "audio-merge-audio",
  "audio-mix-audio",
  "audio-remove-audio-from-video",
  "audio-remove-noise",
  "audio-remove-silence",
  "audio-repair-m4a",
];

describe("Complete Audio Suite QA (15 Tools)", () => {
  it("registers all 15 audio tools with unique IDs and zero PDF/DNG/ebook leakage", () => {
    const ids = TOOLS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const expectedId of EXPECTED_15_AUDIO_TOOL_IDS) {
      expect(ids).toContain(expectedId);
    }

    const forbidden = /\b(pdf|docx|pptx|xlsx|ebook|epub|mobi|azw|dng|raw)\b/i;
    for (const tool of TOOLS) {
      expect(tool.name).not.toMatch(forbidden);
      expect(tool.id).not.toMatch(forbidden);
      expect(["available", "under-development", "coming-soon"]).toContain(tool.status);
    }

    // All 15 audio tools are enabled as available per user request.
    for (const expectedId of EXPECTED_15_AUDIO_TOOL_IDS) {
      expect(TOOLS.find((t) => t.id === expectedId)?.status).toBe("available");
    }
  });

  it("rejects spoofed signatures and accepts genuine audio container magic bytes", () => {
    const htmlSpoof = Buffer.from("<!DOCTYPE html><html>fake</html>", "ascii");
    const mzSpoof = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    expect(verifyFileSignature(htmlSpoof, "any-audio").valid).toBe(false);
    expect(verifyFileSignature(mzSpoof, "any-audio").valid).toBe(false);

    const mp3Id3 = Buffer.from([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00]);
    const wavHeader = Buffer.from("RIFF\x24\x00\x00\x00WAVEfmt ", "binary");
    const flacHeader = Buffer.from("fLaC\x00\x00\x00\x22", "binary");
    const oggHeader = Buffer.from("OggS\x00\x02\x00\x00", "binary");
    const m4aHeader = Buffer.from("\x00\x00\x00\x20ftypM4A ", "binary");
    const aiffHeader = Buffer.from("FORM\x00\x00\x00\x20AIFF", "binary");
    const amrHeader = Buffer.from("#!AMR\n\x00\x00", "binary");

    expect(verifyFileSignature(mp3Id3, "any-audio").valid).toBe(true);
    expect(verifyFileSignature(wavHeader, "any-audio").valid).toBe(true);
    expect(verifyFileSignature(flacHeader, "any-audio").valid).toBe(true);
    expect(verifyFileSignature(oggHeader, "any-audio").valid).toBe(true);
    expect(verifyFileSignature(m4aHeader, "any-audio").valid).toBe(true);
    expect(verifyFileSignature(aiffHeader, "any-audio").valid).toBe(true);
    expect(verifyFileSignature(amrHeader, "any-audio").valid).toBe(true);
  });

  it("redacts server temp paths and sanitizes unsafe filenames", () => {
    expect(redactTempPaths("Error opening /tmp/convertonlinething/jobs/abc/input.mp3")).not.toContain(
      "/tmp/convertonlinething",
    );
    expect(
      redactTempPaths("Error opening C:\\Users\\test\\convertonlinething\\jobs\\abc\\in.wav"),
    ).not.toContain("C:\\Users\\test");
    expect(sanitizeFilename("../../etc/passwd.mp3", "safe")).not.toContain("..");
    expect(sanitizeFilename('track"\r\nX-Injected:1.mp3', "safe")).not.toMatch(/[\r\n"]/);
  });

  it("validates audio tool option schemas and rejects invalid bounds", () => {
    expect(changeAudioSpeedOptionsSchema.safeParse({ speed: 0 }).success).toBe(false);
    expect(changeAudioSpeedOptionsSchema.safeParse({ speed: 1.5, preservePitch: true }).success).toBe(true);
    expect(compressAudioOptionsSchema.safeParse({ preset: "balanced", outputFormat: "mp3" }).success).toBe(true);
    expect(cutAudioOptionsSchema.safeParse({ startSeconds: 10, endSeconds: 5 }).success).toBe(false);
    expect(cutAudioOptionsSchema.safeParse({ startSeconds: 1, endSeconds: 5 }).success).toBe(true);
    expect(increaseVolumeOptionsSchema.safeParse({ mode: "loudness", targetLufs: -14 }).success).toBe(true);
    expect(mergeAudioOptionsSchema.safeParse({ gapSeconds: 0.5, outputFormat: "mp3" }).success).toBe(true);
    expect(mixAudioOptionsSchema.safeParse({ tracks: [{ volume: 1 }, { volume: 0.8 }] }).success).toBe(true);
    expect(audioToVideoOptionsSchema.safeParse({ style: "waveform", aspectRatio: "16:9" }).success).toBe(true);
    expect(removeNoiseOptionsSchema.safeParse({ preset: "balanced", outputFormat: "wav" }).success).toBe(true);
    expect(repairM4aOptionsSchema.safeParse({ allowReencode: true }).success).toBe(true);
  });

  it("produces shell-free FFmpeg arg arrays for cross-tool intermediate workflows", () => {
    const intermediate = "stage.wav";
    const speedArgs = buildChangeAudioSpeedArgs({
      inputPath: intermediate,
      outputPath: "speed.wav",
      sampleRate: 44100,
      options: {
        speed: 1.25,
        preservePitch: true,
        outputFormat: "wav",
      },
    });
    const cutArgs = buildCutAudioArgs({
      inputPath: "speed.wav",
      outputPath: "cut.wav",
      options: {
        startSeconds: 0,
        endSeconds: 5,
        mode: "precise",
        outputFormat: "wav",
      },
    });
    const volArgs = buildIncreaseVolumeArgs({
      inputPath: "cut.wav",
      outputPath: "vol.wav",
      options: {
        mode: "loudness",
        targetLufs: -14,
        gainDb: 0,
        preventClipping: true,
        outputFormat: "wav",
      },
    });
    const mergeArgs = buildMergeAudioArgs({
      audioPaths: ["vol.wav", "cut.wav"],
      outputPath: "merged.wav",
      options: {
        gapSeconds: 0,
        normalize: false,
        outputFormat: "wav",
      },
    });
    const mixArgs = buildMixAudioArgs({
      audioPaths: ["merged.wav", "vol.wav"],
      outputPath: "mixed.wav",
      options: {
        tracks: [
          { volume: 1, muted: false, solo: false, pan: 0, delaySeconds: 0 },
          { volume: 0.8, muted: false, solo: false, pan: 0, delaySeconds: 0 },
        ],
        durationMode: "longest",
        normalize: true,
        preventClipping: true,
        outputFormat: "wav",
      },
    });
    const compressArgs = buildCompressAudioArgs({
      inputPath: "mixed.wav",
      outputPath: "comp.mp3",
      options: {
        preset: "balanced",
        outputFormat: "mp3",
        sampleRate: "source",
        channels: "source",
        preserveMetadata: true,
      },
    });
    const denoiseArgs = buildRemoveNoiseArgs({
      inputPath: "comp.mp3",
      outputPath: "clean.wav",
      options: {
        preset: "light",
        reductionDb: 12,
        noiseFloorDb: -30,
        outputFormat: "wav",
      },
    });
    const vizArgs = buildAudioToVideoArgs({
      audioPath: "clean.wav",
      outputPath: "viz.mp4",
      options: {
        style: "waveform",
        aspectRatio: "16:9",
        resolution: "720p",
        backgroundColor: "#000000",
        accentColor: "#0042FF",
        fps: 30,
      },
    });
    const remuxArgs = buildRemuxM4aArgs("bad.m4a", "fixed.m4a");
    const reencodeArgs = buildReencodeM4aArgs("bad.m4a", "fixed2.m4a");

    for (const argv of [
      speedArgs,
      cutArgs,
      volArgs,
      mergeArgs,
      mixArgs,
      compressArgs,
      denoiseArgs,
      vizArgs,
      remuxArgs,
      reencodeArgs,
    ]) {
      expect(Array.isArray(argv)).toBe(true);
      expect(argv.length).toBeGreaterThan(2);
    }
  });
});
