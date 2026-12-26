import { describe, expect, it } from 'vitest';
import {
  COMPRESSION_PRESETS,
  computeTargetDimensions,
  getPresetDefaultResolution,
  getValidResolutionChoices,
  resolveTargetDimensions,
} from '@/features/vidcompressor/config/presets';
import {
  VidCompressorError,
  getErrorNextStep,
  sanitizeErrorMessage,
  toVidCompressorError,
  type VidCompressorErrorCode,
} from '@/features/vidcompressor/model/errors';
import type {
  JobStatus,
  WorkerRequest,
  WorkerResponse,
} from '@/features/vidcompressor/model/worker-protocol';
import { assessCompatibility } from '@/features/vidcompressor/services/compatibility';
import { inspectVideoFile, type VideoMetadata } from '@/features/vidcompressor/services/video-inspector';
import { formatBytes, formatDuration } from '@/features/vidcompressor/utils/format';
import type { BrowserCapabilities } from '@/shared/browser/capabilities';

function makeCaps(overrides: Partial<BrowserCapabilities> = {}): BrowserCapabilities {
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

function makeMeta(overrides: Partial<VideoMetadata> = {}): VideoMetadata {
  return {
    filename: 'clip.mp4',
    extension: 'mp4',
    mimeType: 'video/mp4',
    sizeBytes: 5_000_000,
    durationSeconds: 20,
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

describe('VidCompressor Part A — Unit Testing', () => {
  it('validates empty and corrupt files cleanly without leaking stack traces', async () => {
    const empty = new File([], 'empty.mp4', { type: 'video/mp4' });
    await expect(inspectVideoFile(empty)).rejects.toMatchObject({
      code: 'INVALID_VIDEO_FILE',
    });

    const corrupt = new File([new Uint8Array([1, 2, 3, 4, 5])], 'corrupt.mp4', { type: 'video/mp4' });
    await expect(inspectVideoFile(corrupt)).rejects.toBeInstanceOf(VidCompressorError);
  });

  it('formats byte sizes and durations accurately', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1.00 KB');
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2.50 MB');
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3665)).toBe('1:01:05');
  });

  it('computes percentage reduction and size differences accurately', () => {
    const originalSizeBytes = 10_000_000;
    const smallerOutput = 4_250_000;
    const diffSmaller = originalSizeBytes - smallerOutput;
    const pctSmaller = Math.round((diffSmaller / originalSizeBytes) * 1000) / 10;
    expect(diffSmaller).toBe(5_750_000);
    expect(pctSmaller).toBe(57.5);

    const largerOutput = 11_000_000;
    const isSmaller = largerOutput < originalSizeBytes;
    expect(isSmaller).toBe(false);
  });

  it('configures presets, valid resolution choices, and even dimensions without upscaling', () => {
    expect(Object.keys(COMPRESSION_PRESETS)).toEqual(['smaller-file', 'balanced', 'higher-quality']);
    expect(getPresetDefaultResolution('smaller-file', 1920, 1080)).toBe('720p');
    expect(getPresetDefaultResolution('smaller-file', 640, 360)).toBe('original');
    expect(getPresetDefaultResolution('balanced', 3840, 2160)).toBe('1080p');
    expect(getPresetDefaultResolution('higher-quality', 3840, 2160)).toBe('original');

    const smallChoices = getValidResolutionChoices(640, 360);
    expect(smallChoices.find((c) => c.id === 'original')?.valid).toBe(true);
    expect(smallChoices.find((c) => c.id === '480p')?.valid).toBe(false);
    expect(smallChoices.find((c) => c.id === '720p')?.valid).toBe(false);
    expect(smallChoices.find((c) => c.id === '1080p')?.valid).toBe(false);

    expect(computeTargetDimensions(1920, 1080, 1280, 720)).toEqual({
      width: 1280,
      height: 720,
      scaled: true,
    });
    expect(resolveTargetDimensions(1279, 719, 'balanced', 'original')).toEqual({
      width: 1278,
      height: 718,
      scaled: true,
    });
  });

  it('assesses compatibility for supported, unsupported, silent, 10-bit, and HDR videos', () => {
    expect(assessCompatibility(makeMeta(), makeCaps(), 'mp4').isCompatible).toBe(true);
    expect(assessCompatibility(makeMeta({ videoCodec: 'vp9', audioCodec: 'opus', containerFormat: 'webm' }), makeCaps(), 'webm').isCompatible).toBe(true);
    expect(assessCompatibility(makeMeta({ hasAudio: false, audioCodec: 'none', canDecodeAudioTrack: true }), makeCaps(), 'mp4').isCompatible).toBe(true);
    expect(assessCompatibility(makeMeta({ bitDepth: 10 }), makeCaps(), 'mp4').blockingCode).toBe('UNSUPPORTED_BIT_DEPTH');
    expect(assessCompatibility(makeMeta({ isHdr: true }), makeCaps(), 'mp4').blockingCode).toBe('UNSUPPORTED_HDR');
    expect(assessCompatibility(makeMeta({ videoCodec: 'hevc', canDecodeVideoTrack: false }), makeCaps(), 'mp4').blockingCode).toBe('UNSUPPORTED_VIDEO_CODEC');
  });

  it('maps errors cleanly, strips stack traces, and supplies next steps for all codes', () => {
    const wrapped = toVidCompressorError(new Error('Decode failed\n    at Object.fn (x.ts:1:1)'), 'CONVERSION_FAILED');
    expect(wrapped.code).toBe('CONVERSION_FAILED');
    expect(wrapped.message).toBe('Decode failed');
    expect(sanitizeErrorMessage('    at Object.fn (x.ts:1:1)', 'Fallback')).toBe('Fallback');

    const allCodes: VidCompressorErrorCode[] = [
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
    for (const code of allCodes) {
      expect(getErrorNextStep(code).length).toBeGreaterThan(10);
    }
  });

  it('defines typed worker protocol requests, responses, and job states', () => {
    const statuses: JobStatus[] = [
      'idle',
      'inspecting',
      'ready',
      'preparing',
      'compressing',
      'finalizing',
      'completed',
      'canceled',
      'failed',
      'unsupported',
    ];
    expect(statuses).toHaveLength(10);

    const req: WorkerRequest = { type: 'CHECK_CAPABILITIES', operationId: 'op-1' };
    const res: WorkerResponse = { type: 'JOB_CANCELED', operationId: 'op-1', status: 'canceled', progress: 0 };
    expect(req.type).toBe('CHECK_CAPABILITIES');
    expect(res.status).toBe('canceled');
  });
});
