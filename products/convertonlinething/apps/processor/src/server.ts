import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import {
  HttpSegmentationProvider,
  registerSegmentationProvider,
} from "@convertonlinething/media-engine";
import { loadConfig } from "./config/env";
import { LocalStorageAdapter } from "./services/storage";
import { ProgressService } from "./services/progress";
import { JobManager } from "./services/job-manager";
import { startCleanupSchedule } from "./services/cleanup";
import { executeJob } from "./workers/job-runner";
import { registerHealthRoute } from "./routes/health";
import { registerCapabilitiesRoute } from "./routes/capabilities";
import { registerInspectRoute } from "./routes/inspect";
import { registerJobRoutes } from "./routes/jobs";

async function start() {
  const config = loadConfig();
  if (config.segmentationServiceUrl) {
    registerSegmentationProvider(
      new HttpSegmentationProvider({
        baseUrl: config.segmentationServiceUrl,
        token: config.segmentationServiceToken,
      }),
    );
  }
  const app = Fastify({
    logger: {
      level: config.logLevel,
      redact: ["req.headers.authorization", "req.headers.cookie"],
    },
  });

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin || config.allowedOrigins.includes(origin)) {
        cb(null, true);
      } else {
        cb(null, false);
      }
    },
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
  });

  app.setErrorHandler((error, request, reply) => {
    const statusCode =
      typeof (error as { statusCode?: unknown }).statusCode === "number"
        ? (error as { statusCode: number }).statusCode
        : 500;
    if (statusCode >= 500) {
      request.log.error({ err: error }, "Unhandled processor error");
      return reply.code(500).send({ error: "Internal processing service error." });
    }
    const message = error instanceof Error ? error.message : "Request failed.";
    return reply.code(statusCode).send({ error: message });
  });

  await app.register(rateLimit, {
    max: config.rateLimitMax,
    timeWindow: config.rateLimitWindow,
  });

  await app.register(multipart, {
    limits: {
      files: 20,
      fields: 6,
      fileSize: Math.max(config.maxJobSizeBytes, config.maxVideoJobSizeBytes),
      fieldSize: 32 * 1024,
    },
  });

  const storage = new LocalStorageAdapter(config.tempDir);
  const progress = new ProgressService();
  const jobManager = new JobManager(
    config.maxConcurrentJobs,
    config.outputTtlSeconds,
    progress,
    storage,
  );

  jobManager.setWorker((job) => executeJob(job, jobManager, storage, config));
  const cleanupTimer = startCleanupSchedule(jobManager);

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "Shutting down convertonlinething processor gracefully...");
    clearInterval(cleanupTimer);
    await jobManager.cancelAllActive();
    await app.close();
    process.exit(0);
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));

  registerHealthRoute(app, config, jobManager);
  registerCapabilitiesRoute(app, config);
  registerInspectRoute(app, config, storage);
  registerJobRoutes(app, config, jobManager, progress, storage);

  await app.listen({ port: config.port, host: "0.0.0.0" });
  app.log.info(`convertonlinething processor listening on port ${config.port}`);
}

start().catch((err) => {
  console.error("Failed to start convertonlinething processor:", err);
  process.exit(1);
});
