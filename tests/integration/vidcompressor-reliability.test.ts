import { describe, expect, it } from 'vitest';
import {
  VidCompressorError,
  getErrorNextStep,
  sanitizeErrorMessage,
  type VidCompressorErrorCode,
} from '@/features/vidcompressor/model/errors';
import { assessCompatibility } from '@/features/vidcompressor/services/compatibility';
import { runVideoCompression } from '@/features/vidcompressor/services/compression-engine';
import { resolveTargetDimensions } from '@/features/vidcompressor/config/presets';
import type { BrowserCapabilities } from '@/shared/browser/capabilities';
import type { VideoMetadata } from '@/features/vidcompressor/services/video-inspector';

function caps(overrides: Partial<BrowserCapabilities> = {}): BrowserCapabilities {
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
    supportedOutputs: { mp4: true, webm: true },
    ...overrides,
  };
}

function meta(overrides: Partial<VideoMetadata> = {}): VideoMetadata {
  return {
    filename: 'video.mp4',
    extension: 'mp4',
    mimeType: 'video/mp4',
    sizeBytes: 2 * 1024 * 1024,
    durationSeconds: 10,
    containerFormat: 'mp4',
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

describe('VidCompressor reliability matrix', () => {
  it('accepts MOV input with supported H.264 and AAC codecs', () => {
    const mov = meta({ filename: 'clip.mov', extension: 'mov', mimeType: 'video/quicktime', containerFormat: 'quicktime' });
    const res = assessCompatibility(mov, caps(), 'mp4');
    expect(res.isCompatible).toBe(true);
  });

  it('rejects HEVC when browser cannot decode HEVC', () => {
    const hevc = meta({ videoCodec: 'hevc', canDecodeVideoTrack: false });
    const res = assessCompatibility(hevc, caps(), 'mp4');
    expect(res.isCompatible).toBe(false);
    expect(res.blockingCode).toBe('UNSUPPORTED_VIDEO_CODEC');
  });

  it('rejects 10-bit video and HDR video explicitly without washing out colors', () => {
    expect(assessCompatibility(meta({ bitDepth: 10 }), caps(), 'mp4').blockingCode).toBe('UNSUPPORTED_BIT_DEPTH');
    expect(assessCompatibility(meta({ isHdr: true, colorTransfer: 'smpte2084' }), caps(), 'mp4').blockingCode).toBe('UNSUPPORTED_HDR');
  });

  it('handles encoder unavailability cleanly for MP4 or WebM', () => {
    const noAvcEnc = caps({
      videoCodecs: {
        ...caps().videoCodecs,
        avc: { codec: 'avc', decodable: true, encodable: false },
      },
      supportedOutputs: { mp4: false, webm: true },
    });
    const res = assessCompatibility(meta(), noAvcEnc, 'mp4');
    expect(res.isCompatible).toBe(false);
    expect(res.blockingCode).toBe('UNSUPPORTED_VIDEO_CODEC');
  });

  it('clamps odd original dimensions to even integers for encoder safety', () => {
    expect(resolveTargetDimensions(853, 480, 'balanced', 'original')).toEqual({
      width: 852,
      height: 480,
      scaled: true,
    });
  });

  it('sanitizes stack traces and provides next-step guidance for every error code', () => {
    const clean = sanitizeErrorMessage('Error: boom\n    at Object.run (src/foo.ts:12:4)', 'Fallback');
    expect(clean).toBe('Error: boom');
    const stackLine = sanitizeErrorMessage('    at Object.run (src/foo.ts:12:4)', 'Fallback');
    expect(stackLine).toBe('Fallback');

    const codes: VidCompressorErrorCode[] = [
      'UNSUPPORTED_BROWSER',
      'UNSUPPORTED_VIDEO_CODEC',
      'UNSUPPORTED_AUDIO_CODEC',
      'INVALID_VIDEO_FILE',
      'CORRUPTED_VIDEO',
      'UNSUPPORTED_HDR',
      'UNSUPPORTED_BIT_DEPTH',
      'WORKER_INITIALIZATION_FAILED',
      'FILE_INSPECTION_FAILED',
      'CONVERSION_CANCELED',
      'CONVERSION_FAILED',
      'CONVERSION_INVALID_TRACKS',
      'FILE_TOO_LARGE_FOR_MEMORY',
      'JOB_ALREADY_RUNNING',
    ];
    for (const c of codes) {
      expect(getErrorNextStep(c).length).toBeGreaterThan(10);
    }
  });

  it('rejects oversized inputs when direct disk streaming is unavailable', async () => {
    const fakeLarge = new File(['x'], 'huge.mp4', { type: 'video/mp4' });
    Object.defineProperty(fakeLarge, 'size', { value: 300 * 1024 * 1024 });
    await expect(
      runVideoCompression(fakeLarge, { presetId: 'balanced', targetContainer: 'mp4' }),
    ).rejects.toBeInstanceOf(VidCompressorError);
  });
});
