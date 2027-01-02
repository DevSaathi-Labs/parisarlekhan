import type { FastifyInstance } from "fastify";
import {
  inspectImage,
  inspectVideoForAudio,
  readAudioMetadata,
} from "@convertonlinething/media-engine";
import type { ProcessorConfig } from "../config/env";
import type { StorageAdapter } from "../services/storage";
import { saveMultipartStream } from "../services/upload";
import crypto from "node:crypto";

export function registerInspectRoute(
  app: FastifyInstance,
  config: ProcessorConfig,
  storage: StorageAdapter,
): void {
  app.post("/v1/inspect", async (request, reply) => {
    const tempId = `inspect-${crypto.randomUUID()}`;
    const workDir = await storage.ensureJobDir(tempId);

    try {
      const part = await request.file();
      if (!part) {
        return reply.code(400).send({ error: "No file uploaded." });
      }

      const kind =
        part.fieldname === "audio"
          ? "audio"
          : part.fieldname === "video"
            ? "video"
            : "image";
      const uploaded = await saveMultipartStream(
        part,
        workDir,
        kind,
        kind === "video" ? config.maxVideoJobSizeBytes : config.maxJobSizeBytes,
      );

      if (kind === "audio") {
        const audio = await readAudioMetadata(uploaded.filePath, {
          ffprobePath: config.ffprobePath,
        });
        return reply.send({ kind: "audio", audio });
      }

      if (kind === "video") {
        const video = await inspectVideoForAudio(uploaded.filePath, {
          ffprobePath: config.ffprobePath,
        });
        return reply.send({ kind: "video", video });
      }

      const image = await inspectImage(uploaded.filePath, {
        magickPath: config.magickPath,
      });
      return reply.send({ kind: "image", image });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not inspect the uploaded file.";
      return reply.code(400).send({ error: message });
    } finally {
      await storage.removeJobDir(tempId);
    }
  });
}
