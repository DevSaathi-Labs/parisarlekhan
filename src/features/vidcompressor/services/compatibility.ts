import type { BrowserCapabilities, SupportedOutputContainer } from '@/shared/browser/capabilities';
import type { VideoMetadata } from '@/features/vidcompressor/services/video-inspector';
import type { VidCompressorErrorCode } from '@/features/vidcompressor/model/errors';

export interface CompatibilityAssessment {
  canInspect: boolean;
  canDecodeVideo: boolean;
  canEncodeVideo: boolean;
  canDecodeAudio: boolean;
  canEncodeAudio: boolean;
  containerSupportsTracks: boolean;
  isCompatible: boolean;
  blockingCode: VidCompressorErrorCode | null;
  blockingReason: string | null;
  warnings: string[];
}

export function assessCompatibility(
  metadata: VideoMetadata,
  capabilities: BrowserCapabilities,
  targetContainer: SupportedOutputContainer,
): CompatibilityAssessment {
  const warnings: string[] = [];

  if (!capabilities.supported) {
    return {
      canInspect: true,
      canDecodeVideo: false,
      canEncodeVideo: false,
      canDecodeAudio: !metadata.hasAudio,
      canEncodeAudio: !metadata.hasAudio,
      containerSupportsTracks: false,
      isCompatible: false,
      blockingCode: 'UNSUPPORTED_BROWSER',
      blockingReason: capabilities.unsupportedReason || 'This browser does not support WebCodecs video compression.',
      warnings,
    };
  }

  if (metadata.isHdr === true) {
    return {
      canInspect: true,
      canDecodeVideo: metadata.canDecodeVideoTrack,
      canEncodeVideo: false,
      canDecodeAudio: metadata.canDecodeAudioTrack,
      canEncodeAudio: false,
      containerSupportsTracks: false,
      isCompatible: false,
      blockingCode: 'UNSUPPORTED_HDR',
      blockingReason: `HDR video (${metadata.colorTransfer}) is not supported because browser encoders cannot guarantee accurate HDR-to-SDR tone mapping.`,
      warnings,
    };
  }

  if (metadata.bitDepth === 10 || metadata.bitDepth === 12) {
    return {
      canInspect: true,
      canDecodeVideo: metadata.canDecodeVideoTrack,
      canEncodeVideo: false,
      canDecodeAudio: metadata.canDecodeAudioTrack,
      canEncodeAudio: false,
      containerSupportsTracks: false,
      isCompatible: false,
      blockingCode: 'UNSUPPORTED_BIT_DEPTH',
      blockingReason: `${metadata.bitDepth}-bit video is not supported in this browser MVP without verified 10-bit encoder support.`,
      warnings,
    };
  }

  if (metadata.videoCodec === 'unknown' || !metadata.canDecodeVideoTrack) {
    return {
      canInspect: true,
      canDecodeVideo: false,
      canEncodeVideo: false,
      canDecodeAudio: metadata.canDecodeAudioTrack,
      canEncodeAudio: false,
      containerSupportsTracks: false,
      isCompatible: false,
      blockingCode: 'UNSUPPORTED_VIDEO_CODEC',
      blockingReason: `Input video codec "${metadata.videoCodec}" cannot be decoded in this browser.`,
      warnings,
    };
  }

  const targetVideoCodec = targetContainer === 'mp4' ? capabilities.videoCodecs.avc : capabilities.videoCodecs.vp9;
  const canEncodeVideo = targetVideoCodec.encodable;
  if (!canEncodeVideo) {
    return {
      canInspect: true,
      canDecodeVideo: true,
      canEncodeVideo: false,
      canDecodeAudio: metadata.canDecodeAudioTrack,
      canEncodeAudio: false,
      containerSupportsTracks: false,
      isCompatible: false,
      blockingCode: 'UNSUPPORTED_VIDEO_CODEC',
      blockingReason: `This browser cannot encode ${targetContainer.toUpperCase()} (${targetVideoCodec.codec}) video.`,
      warnings,
    };
  }

  const canDecodeAudio = !metadata.hasAudio || metadata.canDecodeAudioTrack;
  if (metadata.hasAudio && !canDecodeAudio) {
    return {
      canInspect: true,
      canDecodeVideo: true,
      canEncodeVideo: true,
      canDecodeAudio: false,
      canEncodeAudio: false,
      containerSupportsTracks: false,
      isCompatible: false,
      blockingCode: 'UNSUPPORTED_AUDIO_CODEC',
      blockingReason: `Input audio codec "${metadata.audioCodec}" cannot be decoded in this browser.`,
      warnings,
    };
  }

  const targetAudioOk =
    !metadata.hasAudio ||
    (targetContainer === 'mp4'
      ? capabilities.audioCodecs.aac.encodable || capabilities.audioCodecs.opus.encodable
      : capabilities.audioCodecs.opus.encodable);

  if (!targetAudioOk) {
    return {
      canInspect: true,
      canDecodeVideo: true,
      canEncodeVideo: true,
      canDecodeAudio: true,
      canEncodeAudio: false,
      containerSupportsTracks: false,
      isCompatible: false,
      blockingCode: 'UNSUPPORTED_AUDIO_CODEC',
      blockingReason: `This browser cannot encode compatible audio for ${targetContainer.toUpperCase()}.`,
      warnings,
    };
  }

  if (metadata.isVariableFrameRate === true) {
    warnings.push('Variable frame rate (VFR) input detected; timestamps will be preserved during transcoding.');
  }
  if (typeof metadata.rotation === 'number' && metadata.rotation !== 0) {
    warnings.push(`Rotation metadata (${metadata.rotation}°) detected and will be preserved.`);
  }

  return {
    canInspect: true,
    canDecodeVideo: true,
    canEncodeVideo: true,
    canDecodeAudio: true,
    canEncodeAudio: true,
    containerSupportsTracks: true,
    isCompatible: true,
    blockingCode: null,
    blockingReason: null,
    warnings,
  };
}
