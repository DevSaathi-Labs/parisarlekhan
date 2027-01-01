import { z } from "zod";

export const VIDEO_EDIT_OPERATIONS = [
  "add-audio",
  "add-background",
  "add-image",
  "add-text",
  "add-transition",
  "add-watermark",
  "blur-video",
  "brighten-video",
  "change-speed",
  "compress-video",
  "cut-video",
  "merge-video",
  "resize-video",
  "rotate-video",
  "stabilize-video",
  "increase-volume",
  "split-screen",
  "sync-av",
  "repair-mp4",
] as const;

export type VideoEditOperation = (typeof VIDEO_EDIT_OPERATIONS)[number];

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Must be a #RRGGBB hex color");

export const videoEditOptionsSchema = z.object({
  operation: z.enum(VIDEO_EDIT_OPERATIONS),
  outputFilename: z.string().max(120).optional(),

  // blur-video
  blurStrength: z.number().min(1).max(30).default(10),

  // brighten-video
  brightness: z.number().min(-0.5).max(0.5).default(0.1),
  contrast: z.number().min(0.5).max(2.0).default(1.05),

  // change-speed
  speed: z.number().min(0.25).max(4.0).default(1.5),

  // compress-video
  crf: z.number().int().min(18).max(36).default(28),
  maxHeight: z.number().int().min(240).max(2160).optional(),

  // cut-video
  startSeconds: z.number().min(0).default(0),
  endSeconds: z.number().min(0.1).optional(),
  fastCopy: z.boolean().default(false),

  // resize-video
  width: z.number().int().min(64).max(3840).optional(),
  height: z.number().int().min(64).max(2160).optional(),
  fitMode: z.enum(["contain", "cover"]).default("contain"),

  // rotate-video
  rotateMode: z
    .enum(["90-cw", "90-ccw", "180", "hflip", "vflip"])
    .default("90-cw"),

  // increase-volume
  gainDb: z.number().min(-12).max(24).default(6),
  normalizeLoudness: z.boolean().default(false),

  // sync-av
  audioOffsetSeconds: z.number().min(-30).max(30).default(0),

  // add-background
  aspectRatio: z.enum(["16:9", "9:16", "1:1"]).default("16:9"),
  backgroundColor: hexColorSchema.default("#000000"),

  // add-text / add-watermark
  text: z.string().max(120).default("convertonlinething"),
  fontSize: z.number().int().min(14).max(120).default(36),
  textColor: hexColorSchema.default("#FFFFFF"),
  opacity: z.number().min(0.1).max(1.0).default(0.85),
  position: z
    .enum(["center", "top-left", "top-right", "bottom-left", "bottom-right"])
    .default("bottom-right"),

  // add-audio
  audioMixMode: z.enum(["replace", "mix"]).default("replace"),
  audioVolume: z.number().min(0).max(2).default(1),

  // add-image
  overlayScalePercent: z.number().min(5).max(60).default(20),

  // add-transition
  transitionDuration: z.number().min(0.2).max(5).default(1),

  // split-screen
  splitLayout: z.enum(["side-by-side", "stacked"]).default("side-by-side"),

  // repair-mp4
  allowReencode: z.boolean().default(true),
});

export type VideoEditOptions = z.infer<typeof videoEditOptionsSchema>;
