import type { FastifyInstance } from "fastify";
import {
  detectMediaConversionCapabilities,
  detectVideoToAudioCapabilities,
} from "@convertonlinething/media-engine";
import type { ProcessorConfig } from "../config/env";

export function registerCapabilitiesRoute(
  app: FastifyInstance,
  config: ProcessorConfig,
): void {
  app.get("/v1/capabilities", async () => {
    const [v2a, conv] = await Promise.all([
      detectVideoToAudioCapabilities(config.ffmpegPath),
      detectMediaConversionCapabilities(config.ffmpegPath),
    ]);

    return {
      videoToAudioFormats: v2a.videoToAudioFormats,
      audioConvertFormats: conv.audioConvertFormats,
      videoConvertFormats: conv.videoConvertFormats,
      encoders: { ...v2a.encoders, ...conv.encoders },
      muxers: conv.muxers,
    };
  });
}
