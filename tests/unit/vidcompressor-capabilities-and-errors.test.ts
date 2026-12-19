import { describe, it, expect, vi, afterEach } from 'vitest';
import { detectBrowserCapabilities, type BrowserCapabilities } from '@/shared/browser/capabilities';
import { assessCompatibility } from '@/features/vidcompressor/services/compatibility';
import { computeTargetDimensions } from '@/features/vidcompressor/config/presets';
import type { VideoMetadata } from '@/features/vidcompressor/services/video-inspector';

function makeBaseMetadata(overrides: Partial<VideoMetadata> = {}): VideoMetadata {
  return {
    filename: 'clip.mp4',
    extension: '.mp4',
    mimeType: 'video/mp4',
    sizeBytes: 1_000_000,
    durationSeconds: 10,
    containerFormat: 'MP4',
    videoCodec: 'avc',
    videoCodecParameterString: 'avc1.4d001f',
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

function makeSupportedCaps(overrides: Partial<BrowserCapabilities> = {}): BrowserCapabilities {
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
      vp9: { codec: 'vp9', decodable: true, encodable: true },
      vp8: { codec: 'vp8', decodable: true, encodable: true },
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

describe('VidCompressor — Browser Capability Detection & Compatibility', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('detects unsupported runtime when WebCodecs / Worker are missing (e.g. Node or Firefox Android)', async () => {
    const caps = await detectBrowserCapabilities();
    expect(caps.hasWebCodecs).toBe(false);
    expect(caps.supported).toBe(false);
    expect(caps.unsupportedReason).toMatch(/WebCodecs/i);
  });

  it('does not treat decoding support as encoding support', async () => {
    vi.stubGlobal('isSecureContext', true);
    vi.stubGlobal('Worker', class {});
    vi.stubGlobal('VideoDecoder', { isConfigSupported: async () => ({ supported: true }) });
    vi.stubGlobal('VideoEncoder', { isConfigSupported: async () => ({ supported: false }) });
    vi.stubGlobal('AudioDecoder', { isConfigSupported: async () => ({ supported: true }) });
    vi.stubGlobal('AudioEncoder', { isConfigSupported: async () => ({ supported: false }) });

    const caps = await detectBrowserCapabilities();
    expect(caps.videoCodecs.avc.decodable).toBe(true);
    expect(caps.videoCodecs.avc.encodable).toBe(false);
    expect(caps.supported).toBe(false);
    expect(caps.supportedOutputs.mp4).toBe(false);
  });

  it('rejects HDR, 10-bit, and undecodable codecs explicitly while allowing audio-less videos', () => {
    const caps = makeSupportedCaps();

    const hdrRes = assessCompatibility(makeBaseMetadata({ isHdr: true, colorTransfer: 'pq' }), caps, 'mp4');
    expect(hdrRes.isCompatible).toBe(false);
    expect(hdrRes.blockingCode).toBe('UNSUPPORTED_HDR');

    const tenBitRes = assessCompatibility(makeBaseMetadata({ bitDepth: 10 }), caps, 'mp4');
    expect(tenBitRes.isCompatible).toBe(false);
    expect(tenBitRes.blockingCode).toBe('UNSUPPORTED_BIT_DEPTH');

    const badVideoRes = assessCompatibility(makeBaseMetadata({ canDecodeVideoTrack: false }), caps, 'mp4');
    expect(badVideoRes.isCompatible).toBe(false);
    expect(badVideoRes.blockingCode).toBe('UNSUPPORTED_VIDEO_CODEC');

    const noAudioRes = assessCompatibility(
      makeBaseMetadata({ hasAudio: false, audioCodec: 'none', isVariableFrameRate: true, rotation: 90 }),
      caps,
      'mp4',
    );
    expect(noAudioRes.isCompatible).toBe(true);
    expect(noAudioRes.warnings.length).toBe(2);
  });

  it('computes preset target dimensions preserving aspect ratio without upscaling', () => {
    expect(computeTargetDimensions(3840, 2160, 1280, 720)).toEqual({ width: 1280, height: 720, scaled: true });
    expect(computeTargetDimensions(640, 480, 1920, 1080)).toEqual({ width: 640, height: 480, scaled: false });
    expect(computeTargetDimensions(1080, 1920, 1280, 720)).toEqual({ width: 404, height: 720, scaled: true });
  });
});
