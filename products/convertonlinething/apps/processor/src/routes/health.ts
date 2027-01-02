import fs from "node:fs/promises";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import {
  checkBinaryAvailable,
  getConfiguredSegmentationProvider,
} from "@convertonlinething/media-engine";
import type { ProcessorConfig } from "../config/env";
import type { JobManager } from "../services/job-manager";

async function checkTempWritable(tempDir: string): Promise<boolean> {
  const probePath = path.join(tempDir, `.health-${Date.now()}`);
  try {
    await fs.mkdir(tempDir, { recursive: true });
    await fs.writeFile(probePath, "ok", "utf8");
    await fs.rm(probePath, { force: true });
    return true;
  } catch {
    return false;
  }
}

export function registerHealthRoute(
  app: FastifyInstance,
  config: ProcessorConfig,
  jobManager: JobManager,
): void {
  app.get("/v1/health", async (_request, reply) => {
    const [ffmpeg, ffprobe, imagemagick, tempWritable] = await Promise.all([
      checkBinaryAvailable(config.ffmpegPath, "-version"),
      checkBinaryAvailable(config.ffprobePath, "-version"),
      checkBinaryAvailable(config.magickPath, "-version"),
      checkTempWritable(config.tempDir),
    ]);

    const segProvider = getConfiguredSegmentationProvider();
    const segmentationAvailable = segProvider
      ? await segProvider.isAvailable().catch(() => false)
      : false;

    const healthy = ffmpeg && ffprobe && imagemagick && tempWritable;
    return reply.code(healthy ? 200 : 503).send({
      status: healthy ? "ok" : "degraded",
      service: "@convertonlinething/processor",
      dependencies: {
        ffmpeg,
        ffprobe,
        imagemagick,
        tempWritable,
      },
      segmentation: {
        available: segmentationAvailable,
        modelId: segmentationAvailable ? segProvider?.id : undefined,
        license: segmentationAvailable ? segProvider?.license : undefined,
      },
      queue: {
        active: jobManager.getActiveCount(),
        queued: jobManager.getQueueDepth(),
        counts: jobManager.getStatusCounts(),
      },
      timestamp: new Date().toISOString(),
    });
  });
}
