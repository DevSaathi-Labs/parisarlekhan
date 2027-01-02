import path from "node:path";
import os from "node:os";
import { z } from "zod";
import {
  JOB_OUTPUT_TTL_SECONDS,
  MAX_JOB_SIZE_BYTES,
  MAX_VIDEO_JOB_SIZE_BYTES,
} from "@convertonlinething/shared";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  PROCESSOR_PORT: z.coerce.number().int().positive().default(4000),
  PROCESSOR_ALLOWED_ORIGINS: z
    .string()
    .default("http://localhost:3000,http://127.0.0.1:3000"),
  RATE_LIMIT_MAX: z.coerce.number().int().min(5).max(10_000).default(60),
  RATE_LIMIT_WINDOW: z.string().default("1 minute"),
  MAX_JOB_SIZE_BYTES: z.coerce.number().int().positive().default(MAX_JOB_SIZE_BYTES),
  MAX_VIDEO_JOB_SIZE_BYTES: z.coerce.number().int().positive().default(MAX_VIDEO_JOB_SIZE_BYTES),
  MAX_CONCURRENT_JOBS: z.coerce.number().int().min(1).max(16).default(2),
  JOB_OUTPUT_TTL_SECONDS: z.coerce.number().int().min(60).default(JOB_OUTPUT_TTL_SECONDS),
  TEMP_DIR: z.string().min(1).default(path.join(os.tmpdir(), "convertonlinething")),
  FFMPEG_PATH: z.string().min(1).default("ffmpeg"),
  FFPROBE_PATH: z.string().min(1).default("ffprobe"),
  MAGICK_PATH: z.string().min(1).default("magick"),
  SEGMENTATION_SERVICE_URL: z.string().url().optional(),
  SEGMENTATION_SERVICE_TOKEN: z.string().optional(),
});

export type ProcessorConfig = ReturnType<typeof loadConfig>;

export function loadConfig() {
  const parsed = envSchema.parse(process.env);
  const allowedOrigins = parsed.PROCESSOR_ALLOWED_ORIGINS.split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (parsed.NODE_ENV === "production" && allowedOrigins.length === 0) {
    throw new Error("PROCESSOR_ALLOWED_ORIGINS must be configured in production.");
  }

  return {
    nodeEnv: parsed.NODE_ENV,
    logLevel: parsed.LOG_LEVEL,
    port: parsed.PROCESSOR_PORT,
    allowedOrigins,
    rateLimitMax: parsed.RATE_LIMIT_MAX,
    rateLimitWindow: parsed.RATE_LIMIT_WINDOW,
    maxJobSizeBytes: parsed.MAX_JOB_SIZE_BYTES,
    maxVideoJobSizeBytes: parsed.MAX_VIDEO_JOB_SIZE_BYTES,
    maxConcurrentJobs: parsed.MAX_CONCURRENT_JOBS,
    outputTtlSeconds: parsed.JOB_OUTPUT_TTL_SECONDS,
    tempDir: parsed.TEMP_DIR,
    ffmpegPath: parsed.FFMPEG_PATH,
    ffprobePath: parsed.FFPROBE_PATH,
    magickPath: parsed.MAGICK_PATH,
    segmentationServiceUrl: parsed.SEGMENTATION_SERVICE_URL,
    segmentationServiceToken: parsed.SEGMENTATION_SERVICE_TOKEN,
  };
}
