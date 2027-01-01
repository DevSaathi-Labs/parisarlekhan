import {
  AUDIO_FORMAT_PROFILES,
  AUDIO_TARGET_FORMATS,
  isNoOpAudioConversion,
  type AudioConversionDirection,
  type AudioFormatProfile,
  type AudioTargetFormat,
  type ConvertAudioOptions,
} from "@convertonlinething/shared";
import { getAvailableEncoders, getAvailableMuxers } from "../ffmpeg/runner";
import { probeMedia } from "../ffprobe/probe";
import { convertAudio, type ConvertAudioResult } from "../workflows/convert-media";

export interface AudioFormatCapabilityEntry {
  format: AudioTargetFormat;
  profile: AudioFormatProfile;
  supported: boolean;
  selectedEncoder?: string;
  selectedMuxer?: string;
  missingReason?: string;
}

export interface AudioFormatCapabilityReport {
  availableFormats: AudioTargetFormat[];
  entries: Record<AudioTargetFormat, AudioFormatCapabilityEntry>;
}

/**
 * Dynamically inspects installed FFmpeg encoders and muxers against all 11
 * audio format profiles without hardcoding universal availability.
 */
export async function detectAudioFormatCapabilities(
  ffmpegPath?: string,
): Promise<AudioFormatCapabilityReport> {
  const [encSet, muxSet] = await Promise.all([
    getAvailableEncoders(ffmpegPath),
    getAvailableMuxers(ffmpegPath),
  ]);

  const entries = {} as Record<AudioTargetFormat, AudioFormatCapabilityEntry>;
  const availableFormats: AudioTargetFormat[] = [];

  for (const fmt of AUDIO_TARGET_FORMATS) {
    const profile = AUDIO_FORMAT_PROFILES[fmt];
    const selectedEncoder = profile.encoderCandidates.find((c) => encSet.has(c));
    const selectedMuxer = profile.muxerCandidates.find((c) => muxSet.has(c));
    const supported = Boolean(selectedEncoder && selectedMuxer);

    entries[fmt] = {
      format: fmt,
      profile,
      supported,
      selectedEncoder,
      selectedMuxer,
      missingReason: supported
        ? undefined
        : !selectedEncoder
          ? `Missing FFmpeg encoder (tried: ${profile.encoderCandidates.join(", ")})`
          : `Missing FFmpeg muxer (tried: ${profile.muxerCandidates.join(", ")})`,
    };

    if (supported) availableFormats.push(fmt);
  }

  return { availableFormats, entries };
}

export interface AudioConversionPlan {
  sourceCodec: string;
  sourceContainer: string;
  durationSeconds: number;
  targetProfile: AudioFormatProfile;
  selectedEncoder: string;
  selectedMuxer: string;
  isNoOp: boolean;
  warnings: string[];
}

export async function resolveAudioFormatConversionPlan(input: {
  inputPath: string;
  sourceExtension?: string;
  targetFormat: AudioTargetFormat;
  direction?: AudioConversionDirection;
  ffmpegPath?: string;
  ffprobePath?: string;
}): Promise<AudioConversionPlan> {
  const probe = await probeMedia(input.inputPath, { ffprobePath: input.ffprobePath });
  const aStream = (probe.streams ?? []).find((s) => s.codec_type === "audio");
  if (!aStream || !aStream.codec_name) {
    throw new Error("No usable audio stream found in the uploaded file.");
  }

  const report = await detectAudioFormatCapabilities(input.ffmpegPath);
  const cap = report.entries[input.targetFormat];
  if (!cap.supported || !cap.selectedEncoder || !cap.selectedMuxer) {
    throw new Error(
      cap.missingReason ?? `${cap.profile.displayName} is not supported by the installed FFmpeg build.`,
    );
  }

  const warnings: string[] = [];
  const durationSeconds = Number(probe.format?.duration ?? 0);
  const isNoOp = isNoOpAudioConversion({
    sourceCodec: aStream.codec_name,
    sourceExtension: input.sourceExtension,
    targetFormat: input.targetFormat,
  });

  if (cap.profile.kind === "lossless" || cap.profile.kind === "pcm") {
    warnings.push(
      `Converting to ${cap.profile.displayName} does not restore detail discarded by a lossy source.`,
    );
  }
  if (cap.profile.requiresPreviewDerivative) {
    warnings.push(
      `${cap.profile.displayName} playback is not supported natively in all browsers; download the file to play locally.`,
    );
  }

  return {
    sourceCodec: aStream.codec_name,
    sourceContainer: probe.format?.format_name ?? "unknown",
    durationSeconds,
    targetProfile: cap.profile,
    selectedEncoder: cap.selectedEncoder,
    selectedMuxer: cap.selectedMuxer,
    isNoOp,
    warnings,
  };
}

/**
 * Shared audio conversion service entry point for all 11 individual format converters.
 * Reuses `convertAudio()` and `validateAudioOutput()` under one pipeline.
 */
export const audioConversionService = {
  detectCapabilities: detectAudioFormatCapabilities,
  resolvePlan: resolveAudioFormatConversionPlan,
  async convert(input: {
    inputPath: string;
    outputPath: string;
    sourceExtension?: string;
    options: ConvertAudioOptions;
    ffmpegPath?: string;
    ffprobePath?: string;
    signal?: AbortSignal;
    onProgress?: (percent: number, stageMessage: string) => void;
  }): Promise<ConvertAudioResult> {
    const plan = await resolveAudioFormatConversionPlan({
      inputPath: input.inputPath,
      sourceExtension: input.sourceExtension,
      targetFormat: input.options.targetFormat,
      ffmpegPath: input.ffmpegPath,
      ffprobePath: input.ffprobePath,
    });
    if (plan.isNoOp) {
      throw new Error(
        `This file is already encoded as ${plan.targetProfile.displayName} (${plan.sourceCodec}). Choose a different target format.`,
      );
    }
    return convertAudio(input);
  },
};
