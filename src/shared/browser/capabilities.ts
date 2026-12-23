import {
  canDecodeAudio,
  canDecodeVideo,
  canEncodeAudio,
  canEncodeVideo,
  type AudioCodec,
  type VideoCodec,
} from 'mediabunny';

export type SupportedOutputContainer = 'mp4' | 'webm';

export interface CodecProbeResult {
  codec: string;
  decodable: boolean;
  encodable: boolean;
}

export interface BrowserCapabilities {
  isSecureContext: boolean;
  hasWorker: boolean;
  hasWebCodecs: boolean;
  hasVideoEncoder: boolean;
  hasVideoDecoder: boolean;
  hasAudioEncoder: boolean;
  hasAudioDecoder: boolean;
  hasFileSystemWritable: boolean;
  hasSaveFilePicker: boolean;
  supportsDirectDiskStreaming: boolean;
  supported: boolean;
  unsupportedReason: string | null;
  videoCodecs: Record<'avc' | 'hevc' | 'vp9' | 'vp8' | 'av1', CodecProbeResult>;
  audioCodecs: Record<'aac' | 'opus' | 'mp3', CodecProbeResult>;
  supportedOutputs: {
    mp4: boolean;
    webm: boolean;
  };
}

const VIDEO_TEST_CONFIGS: Record<'avc' | 'hevc' | 'vp9' | 'vp8' | 'av1', string> = {
  avc: 'avc1.42001e',
  hevc: 'hvc1.1.6.L93.B0',
  vp9: 'vp09.00.10.08',
  vp8: 'vp8',
  av1: 'av01.0.04M.08',
};

const AUDIO_TEST_CONFIGS: Record<'aac' | 'opus' | 'mp3', { codec: string; sampleRate: number; numberOfChannels: number }> = {
  aac: { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2 },
  opus: { codec: 'opus', sampleRate: 48000, numberOfChannels: 2 },
  mp3: { codec: 'mp3', sampleRate: 48000, numberOfChannels: 2 },
};

async function probeVideoCodec(codec: 'avc' | 'hevc' | 'vp9' | 'vp8' | 'av1', hasDecoder: boolean, hasEncoder: boolean): Promise<CodecProbeResult> {
  const codecString = VIDEO_TEST_CONFIGS[codec];
  let decodable = false;
  let encodable = false;

  if (hasDecoder) {
    try {
      const res = await VideoDecoder.isConfigSupported({ codec: codecString, codedWidth: 640, codedHeight: 360 });
      decodable = Boolean(res?.supported) || (await canDecodeVideo(codec as VideoCodec).catch(() => false));
    } catch {
      decodable = await canDecodeVideo(codec as VideoCodec).catch(() => false);
    }
  }

  if (hasEncoder) {
    try {
      const res = await VideoEncoder.isConfigSupported({
        codec: codecString,
        width: 640,
        height: 360,
        bitrate: 1_000_000,
        framerate: 30,
      });
      encodable = Boolean(res?.supported) || (await canEncodeVideo(codec as VideoCodec).catch(() => false));
    } catch {
      encodable = await canEncodeVideo(codec as VideoCodec).catch(() => false);
    }
  }

  return { codec, decodable, encodable };
}

async function probeAudioCodec(codec: 'aac' | 'opus' | 'mp3', hasDecoder: boolean, hasEncoder: boolean): Promise<CodecProbeResult> {
  const cfg = AUDIO_TEST_CONFIGS[codec];
  let decodable = false;
  let encodable = false;

  if (hasDecoder) {
    try {
      const res = await AudioDecoder.isConfigSupported({
        codec: cfg.codec,
        sampleRate: cfg.sampleRate,
        numberOfChannels: cfg.numberOfChannels,
      });
      decodable = Boolean(res?.supported) || (await canDecodeAudio(codec as AudioCodec).catch(() => false));
    } catch {
      decodable = await canDecodeAudio(codec as AudioCodec).catch(() => false);
    }
  }

  if (hasEncoder) {
    try {
      const res = await AudioEncoder.isConfigSupported({
        codec: cfg.codec,
        sampleRate: cfg.sampleRate,
        numberOfChannels: cfg.numberOfChannels,
        bitrate: 128_000,
      });
      encodable = Boolean(res?.supported) || (await canEncodeAudio(codec as AudioCodec).catch(() => false));
    } catch {
      encodable = await canEncodeAudio(codec as AudioCodec).catch(() => false);
    }
  }

  return { codec, decodable, encodable };
}

export async function detectBrowserCapabilities(): Promise<BrowserCapabilities> {
  const secure = typeof globalThis.isSecureContext === 'boolean' ? globalThis.isSecureContext : true;
  const hasWorker = typeof Worker !== 'undefined';
  const hasVideoEncoder = typeof VideoEncoder !== 'undefined' && typeof VideoEncoder.isConfigSupported === 'function';
  const hasVideoDecoder = typeof VideoDecoder !== 'undefined' && typeof VideoDecoder.isConfigSupported === 'function';
  const hasAudioEncoder = typeof AudioEncoder !== 'undefined' && typeof AudioEncoder.isConfigSupported === 'function';
  const hasAudioDecoder = typeof AudioDecoder !== 'undefined' && typeof AudioDecoder.isConfigSupported === 'function';
  const hasWebCodecs = hasVideoEncoder && hasVideoDecoder;
  const g = globalThis as Record<string, unknown>;
  const handleProto = (g.FileSystemFileHandle as { prototype?: { createWritable?: unknown } } | undefined)?.prototype;
  const hasFileSystemWritable =
    typeof g.FileSystemWritableFileStream !== 'undefined' &&
    typeof handleProto?.createWritable === 'function';
  const hasSaveFilePicker = typeof g.showSaveFilePicker === 'function';
  const supportsDirectDiskStreaming = hasFileSystemWritable;

  const [avc, hevc, vp9, vp8, av1, aac, opus, mp3] = await Promise.all([
    probeVideoCodec('avc', hasVideoDecoder, hasVideoEncoder),
    probeVideoCodec('hevc', hasVideoDecoder, hasVideoEncoder),
    probeVideoCodec('vp9', hasVideoDecoder, hasVideoEncoder),
    probeVideoCodec('vp8', hasVideoDecoder, hasVideoEncoder),
    probeVideoCodec('av1', hasVideoDecoder, hasVideoEncoder),
    probeAudioCodec('aac', hasAudioDecoder, hasAudioEncoder),
    probeAudioCodec('opus', hasAudioDecoder, hasAudioEncoder),
    probeAudioCodec('mp3', hasAudioDecoder, hasAudioEncoder),
  ]);

  const mp4Supported = avc.encodable && (!hasAudioEncoder || aac.encodable || opus.encodable);
  const webmSupported = vp9.encodable && (!hasAudioEncoder || opus.encodable);
  const hasAnyOutput = mp4Supported || webmSupported;

  let unsupportedReason: string | null = null;
  if (!secure) {
    unsupportedReason = 'WebCodecs requires a secure context (HTTPS or localhost).';
  } else if (!hasWebCodecs) {
    unsupportedReason = 'This browser does not support the WebCodecs API (VideoEncoder/VideoDecoder).';
  } else if (!hasAnyOutput) {
    unsupportedReason = 'No supported video encoder (H.264 or VP9) is available in this browser.';
  }

  return {
    isSecureContext: secure,
    hasWorker,
    hasWebCodecs,
    hasVideoEncoder,
    hasVideoDecoder,
    hasAudioEncoder,
    hasAudioDecoder,
    hasFileSystemWritable,
    hasSaveFilePicker,
    supportsDirectDiskStreaming,
    supported: secure && hasWebCodecs && hasAnyOutput,
    unsupportedReason,
    videoCodecs: { avc, hevc, vp9, vp8, av1 },
    audioCodecs: { aac, opus, mp3 },
    supportedOutputs: {
      mp4: mp4Supported,
      webm: webmSupported,
    },
  };
}
