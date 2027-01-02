import { z } from "zod";
import {
  AUDIO_BITRATES,
  AUDIO_OUTPUT_FORMATS,
  AUDIO_SAMPLE_RATES,
  EFFECT_TYPES,
  FIXED_DURATION_SECONDS,
} from "../constants/media";

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex value (e.g. #000000)");

export const mp3MetadataSchema = z.object({
  title: z.string().max(200).optional(),
  artist: z.string().max(200).optional(),
  album: z.string().max(200).optional(),
  year: z
    .string()
    .regex(/^(\d{4})?$/, "Year must be 4 digits")
    .optional(),
  genre: z.string().max(100).optional(),
  track: z
    .string()
    .regex(/^(\d{1,3}(\/\d{1,3})?)?$/, "Track must be a number like 1 or 1/12")
    .optional(),
});

export const effectSettingsSchema = z.object({
  type: z.enum(EFFECT_TYPES).default("none"),
  zoomDirection: z.enum(["in", "out"]).default("in"),
  zoomOrigin: z.enum(["left", "center", "right"]).default("center"),
  zoomLevel: z.number().min(1.05).max(2.0).default(1.2),
  panDirection: z.enum(["left", "right", "up", "down"]).default("left"),
  rotateAngle: z
    .union([z.literal(-90), z.literal(-45), z.literal(45), z.literal(90)])
    .default(45),
  blurDirection: z.enum(["blur-to-clear", "clear-to-blur"]).default("blur-to-clear"),
  pixelateDirection: z
    .enum(["pixelate-to-clear", "clear-to-pixelate"])
    .default("pixelate-to-clear"),
  fadeDirection: z.enum(["in", "out", "both"]).default("in"),
  durationSeconds: z.number().min(0.5).max(60).default(3),
});

export const imagePositionSchema = z
  .enum(["center", "top", "bottom", "left", "right"])
  .default("center");

export const videoSettingsSchema = z.object({
  preset: z.enum(["16:9", "9:16", "1:1"]).default("16:9"),
  imagePosition: imagePositionSchema,
  durationMode: z.enum(["full", "fixed"]).default("full"),
  fixedDurationSeconds: z
    .number()
    .refine(
      (v) => (FIXED_DURATION_SECONDS as readonly number[]).includes(v),
      "Invalid fixed duration preset",
    )
    .optional(),
  backgroundColor: hexColorSchema.default("#000000"),
  effect: effectSettingsSchema.prefault({}),
});

export const addImageToMp3OptionsSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("embed-cover"),
    metadata: mp3MetadataSchema.default({}),
    backgroundColor: hexColorSchema.default("#000000"),
  }),
  z.object({
    mode: z.literal("music-video"),
    metadata: mp3MetadataSchema.default({}),
    video: videoSettingsSchema.prefault({}),
  }),
]);

export const videoToAudioOptionsSchema = z
  .object({
    outputFormat: z.enum(AUDIO_OUTPUT_FORMATS).default("mp3"),
    bitrate: z.enum(AUDIO_BITRATES).default("192k"),
    sampleRate: z
      .number()
      .int()
      .refine(
        (v) => (AUDIO_SAMPLE_RATES as readonly number[]).includes(v),
        "Unsupported sample rate",
      )
      .optional(),
    channels: z.enum(["preserve", "mono", "stereo"]).default("preserve"),
    audioStreamIndex: z.number().int().min(0).max(31).default(0),
    trimStartSeconds: z.number().min(0).max(24 * 3600).optional(),
    trimEndSeconds: z.number().min(0).max(24 * 3600).optional(),
    outputFilename: z.string().max(120).optional(),
  })
  .refine(
    (data) =>
      data.trimStartSeconds === undefined ||
      data.trimEndSeconds === undefined ||
      data.trimEndSeconds > data.trimStartSeconds,
    {
      message: "Trim end time must be after start time.",
      path: ["trimEndSeconds"],
    },
  );
