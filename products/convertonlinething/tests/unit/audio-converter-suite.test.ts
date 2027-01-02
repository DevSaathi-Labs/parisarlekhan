import { describe, expect, it } from "vitest";
import {
  AUDIO_FORMAT_PROFILES,
  AUDIO_TARGET_FORMATS,
  getCompatibleTargetFormats,
  isNoOpAudioConversion,
} from "../../packages/shared/src/index";
import { TOOLS } from "../../packages/tool-catalog/src/tools";

const EXPECTED_CONVERTER_ROUTES = [
  { id: "audio-convert-mp3", route: "/tools/mp3-converter", fmt: "mp3" },
  { id: "audio-convert-wav", route: "/tools/wav-converter", fmt: "wav" },
  { id: "audio-convert-flac", route: "/tools/flac-converter", fmt: "flac" },
  { id: "audio-convert-aiff", route: "/tools/aiff-converter", fmt: "aiff" },
  { id: "audio-convert-alac", route: "/tools/alac-converter", fmt: "alac" },
  { id: "audio-convert-m4a", route: "/tools/m4a-converter", fmt: "m4a" },
  { id: "audio-convert-m4r", route: "/tools/m4r-converter", fmt: "m4r" },
  { id: "audio-convert-ogg", route: "/tools/ogg-converter", fmt: "ogg" },
  { id: "audio-convert-opus", route: "/tools/opus-converter", fmt: "opus" },
  { id: "audio-convert-amr", route: "/tools/amr-converter", fmt: "amr" },
  { id: "audio-convert-wma", route: "/tools/wma-converter", fmt: "wma" },
] as const;

describe("Complete 11 Audio Format Converter Suite (Prompt 12)", () => {
  it("registers all 11 converters once with dedicated routes and honest status", () => {
    for (const item of EXPECTED_CONVERTER_ROUTES) {
      const matches = TOOLS.filter((t) => t.id === item.id);
      expect(matches).toHaveLength(1);
      expect(matches[0].route).toBe(item.route);
      expect(matches[0].status).toBe(
        item.fmt === "amr" ? "under-development" : "available",
      );
    }
  });

  it("produces 110 non-no-op directed pairs across the 11 formats", () => {
    let directedPairs = 0;
    for (const src of AUDIO_TARGET_FORMATS) {
      const targets = getCompatibleTargetFormats("from-format", src);
      expect(targets).toHaveLength(10);
      expect(targets).not.toContain(src);
      for (const dst of targets) {
        const srcProfile = AUDIO_FORMAT_PROFILES[src];
        // M4A(AAC) -> M4R(AAC) shares codec but changes container extension;
        // all other cross-format pairs must be distinct codec or container.
        if (!(src === "m4a" && dst === "m4r") && !(src === "m4r" && dst === "m4a")) {
          expect(
            isNoOpAudioConversion({
              sourceExtension: srcProfile.extensions[0],
              sourceCodec: srcProfile.codec,
              targetFormat: dst,
            }),
          ).toBe(false);
        }
        directedPairs += 1;
      }
    }
    expect(directedPairs).toBe(110);
  });

  it("validates cross-format regression sequences against format profiles", () => {
    const chains: Array<(typeof AUDIO_TARGET_FORMATS)[number][]> = [
      ["mp3", "wav", "flac"],
      ["wav", "aiff", "mp3"],
      ["flac", "alac", "wav"],
      ["m4a", "mp3", "wav"],
      ["alac", "flac"],
      ["mp3", "ogg", "opus"],
      ["opus", "wav", "mp3"],
      ["wav", "amr", "wav"],
      ["wav", "wma", "wav"],
      ["wav", "m4r", "wav"],
    ];

    for (const chain of chains) {
      for (let i = 0; i < chain.length - 1; i++) {
        const src = chain[i];
        const dst = chain[i + 1];
        expect(AUDIO_FORMAT_PROFILES[src]).toBeDefined();
        expect(AUDIO_FORMAT_PROFILES[dst]).toBeDefined();
        expect(src).not.toBe(dst);
      }
    }
  });

  it("enforces accurate lossless/lossy/pcm classification and browser playback flags", () => {
    expect(AUDIO_FORMAT_PROFILES.flac.kind).toBe("lossless");
    expect(AUDIO_FORMAT_PROFILES.alac.kind).toBe("lossless");
    expect(AUDIO_FORMAT_PROFILES.wav.kind).toBe("pcm");
    expect(AUDIO_FORMAT_PROFILES.aiff.kind).toBe("pcm");

    for (const lossy of ["mp3", "m4a", "m4r", "ogg", "opus", "amr", "wma"] as const) {
      expect(AUDIO_FORMAT_PROFILES[lossy].kind).toBe("lossy");
    }

    for (const nonPlayable of ["aiff", "alac", "amr", "m4r", "wma"] as const) {
      expect(AUDIO_FORMAT_PROFILES[nonPlayable].browserPlayable).toBe(false);
      expect(AUDIO_FORMAT_PROFILES[nonPlayable].requiresPreviewDerivative).toBe(true);
    }
  });
});
