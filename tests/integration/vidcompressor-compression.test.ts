import { describe, expect, it } from 'vitest';
import {
  COMPRESSION_PRESETS,
  computeTargetDimensions,
} from '@/features/vidcompressor/config/presets';
import { VidCompressorError } from '@/features/vidcompressor/model/errors';
import { assessCompatibility } from '@/features/vidcompressor/services/compatibility';
import { runVideoCompression } from '@/features/vidcompressor/services/compression-engine';
import type { BrowserCapabilities } from '@/shared/browser/capabilities';
import type { VideoMetadata } from '@/features/vidcompressor/services/video-inspector';

function createSampleMp4Blob(): File {
  const ftyp = new Uint8Array([
    0x00, 0x00, 0x00, 0x18,
    0x66, 0x74, 0x79, 0x70,
    0x69, 0x73, 0x6f, 0x6d,
    0x00, 0x00, 0x02, 0x00,
    0x69, 0x73, 0x6f, 0x6d,
    0x6d, 0x70, 0x34, 0x31,
  ]);
  return new File([ftyp], 'sample.mp4', { type: 'video/mp4' });
}

function createCapabilities(overrides: Partial<BrowserCapabilities> = {}): BrowserCapabilities {
  return {
    isSecureContext: true,
    hasWorker: true,
    hasWebCodecs: true,
    hasVideoEncoder: true,
    hasVideoDecoder: true,
    hasAudioEncoder: true,
    hasAudioDecoder: true,
    hasFileSystemWritable: false,
    hasSaveFilePicker: false,
    supportsDirectDiskStreaming: false,
    supported: true,
    unsupportedReason: null,
    videoCodecs: {
      avc: { codec: 'avc', decodable: true, encodable: true },
      hevc: { codec: 'hevc', decodable: false, encodable: false },
      vp8: { codec: 'vp8', decodable: true, encodable: true },
      vp9: { codec: 'vp9', decodable: true, encodable: true },
      av1: { codec: 'av1', decodable: false, encodable: false },
    },
    audioCodecs: {
      aac: { codec: 'aac', decodable: true, encodable: true },
      opus: { codec: 'opus', decodable: true, encodable: true },
      mp3: { codec: 'mp3', decodable: true, encodable: false },
    },
    supportedOutputs: {
      mp4: true,
      webm: true,
    },
    ...overrides,
  };
}

function createMetadata(overrides: Partial<VideoMetadata> = {}): VideoMetadata {
  return {
    filename: 'clip.mp4',
    extension: 'mp4',
    mimeType: 'video/mp4',
    sizeBytes: 1024 * 1024,
    containerFormat: 'mp4',
    durationSeconds: 12,
    videoCodec: 'avc',
    videoCodecParameterString: 'avc1.640028',
    audioCodec: 'aac',
    audioCodecParameterString: 'mp4a.40.2',
    width: 1920,
    height: 1080,
    frameRate: 30,
    isVariableFrameRate: false,
    bitDepth: 8,
    rotation: 0,
    hasAudio: true,
    isHdr: false,
    colorTransfer: 'bt709',
    canDecodeVideoTrack: true,
    canDecodeAudioTrack: true,
    ...overrides,
  };
}

describe('VidCompressor presets and dimension scaling', () => {
  it('defines smaller-file, balanced, and higher-quality presets', () => {
    expect(COMPRESSION_PRESETS['smaller-file'].maxWidth).toBe(1280);
    expect(COMPRESSION_PRESETS.balanced.maxWidth).toBe(1920);
    expect(COMPRESSION_PRESETS['higher-quality'].maxWidth).toBeNull();
  });

  it('downscales preserving aspect ratio and even dimensions, and never upscales', () => {
    expect(computeTargetDimensions(3840, 2160, 1280, 720)).toEqual({
      width: 1280,
      height: 720,
      scaled: true,
    });
    expect(computeTargetDimensions(640, 360, 1280, 720)).toEqual({
      width: 640,
      height: 360,
      scaled: false,
    });
    expect(computeTargetDimensions(1080, 1920, 1280, 720)).toEqual({
      width: 404,
      height: 720,
      scaled: true,
    });
  });
});

describe('VidCompressor compatibility assessment', () => {
  it('marks standard H.264 + AAC MP4 as compatible when browser supports MP4 output', () => {
    const report = assessCompatibility(createMetadata(), createCapabilities(), 'mp4');
    expect(report.isCompatible).toBe(true);
    expect(report.canInspect).toBe(true);
    expect(report.canDecodeVideo).toBe(true);
    expect(report.canEncodeVideo).toBe(true);
    expect(report.canDecodeAudio).toBe(true);
    expect(report.canEncodeAudio).toBe(true);
    expect(report.containerSupportsTracks).toBe(true);
  });

  it('blocks HDR and 10-bit inputs explicitly instead of silently converting', () => {
    const hdrReport = assessCompatibility(
      createMetadata({ isHdr: true, bitDepth: 10 }),
      createCapabilities(),
      'mp4',
    );
    expect(hdrReport.isCompatible).toBe(false);
    expect(hdrReport.blockingCode).toBe('UNSUPPORTED_HDR');

    const tenBitReport = assessCompatibility(
      createMetadata({ isHdr: false, bitDepth: 10 }),
      createCapabilities(),
      'mp4',
    );
    expect(tenBitReport.isCompatible).toBe(false);
    expect(tenBitReport.blockingCode).toBe('UNSUPPORTED_BIT_DEPTH');
  });

  it('allows silent video without audio tracks when video is compatible', () => {
    const silentReport = assessCompatibility(
      createMetadata({
        hasAudio: false,
        audioCodec: 'unknown',
        audioCodecParameterString: null,
        canDecodeAudioTrack: false,
      }),
      createCapabilities(),
      'mp4',
    );
    expect(silentReport.isCompatible).toBe(true);
    expect(silentReport.canDecodeAudio).toBe(true);
    expect(silentReport.canEncodeAudio).toBe(true);
  });
});

describe('VidCompressor compression engine guardrails', () => {
  it('fails with typed VidCompressorError in environments without WebCodecs', async () => {
    const file = createSampleMp4Blob();
    await expect(
      runVideoCompression(file, {
        presetId: 'balanced',
        targetContainer: 'mp4',
      }),
    ).rejects.toBeInstanceOf(VidCompressorError);
  });
});
