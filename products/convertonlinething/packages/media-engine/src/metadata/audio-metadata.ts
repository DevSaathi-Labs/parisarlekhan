import { parseFile } from "music-metadata";
import type { AudioInspectionResult, Mp3MetadataInput } from "@convertonlinething/shared";
import { probeMedia } from "../ffprobe/probe";

export async function readAudioMetadata(
  audioPath: string,
  options: { ffprobePath?: string } = {},
): Promise<AudioInspectionResult> {
  const probe = await probeMedia(audioPath, { ffprobePath: options.ffprobePath });
  const audioStream = probe.streams?.find((s) => s.codec_type === "audio");

  if (!audioStream) {
    throw new Error("No valid audio stream found in the uploaded file.");
  }

  const probeDuration = Number(probe.format?.duration ?? 0);
  const parsed = await parseFile(audioPath, { duration: true });
  const common = parsed.common;

  const metadata: Mp3MetadataInput = {
    title: common.title ?? undefined,
    artist: common.artist ?? undefined,
    album: common.album ?? undefined,
    year: common.year ? String(common.year) : undefined,
    genre: common.genre?.[0] ?? undefined,
    track:
      common.track?.no != null
        ? common.track.of
          ? `${common.track.no}/${common.track.of}`
          : String(common.track.no)
        : undefined,
  };

  const durationSeconds =
    Number.isFinite(probeDuration) && probeDuration > 0
      ? probeDuration
      : parsed.format.duration ?? 0;

  if (durationSeconds <= 0) {
    throw new Error("Could not determine audio duration. The MP3 file may be corrupted.");
  }

  return {
    format: (probe.format?.format_name ?? "mp3").toUpperCase(),
    durationSeconds,
    bitrate: audioStream.bit_rate ? Number(audioStream.bit_rate) : parsed.format.bitrate,
    sampleRate: audioStream.sample_rate ? Number(audioStream.sample_rate) : parsed.format.sampleRate,
    channels: audioStream.channels ?? parsed.format.numberOfChannels,
    metadata,
    hasCoverArt: Boolean(common.picture && common.picture.length > 0),
  };
}
