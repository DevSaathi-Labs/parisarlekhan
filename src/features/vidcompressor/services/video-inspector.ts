import {
  ALL_FORMATS,
  BlobSource,
  Input,
  UnsupportedInputFormatError,
} from 'mediabunny';
import { VidCompressorError } from '@/features/vidcompressor/model/errors';

export interface VideoMetadata {
  filename: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number;
  containerFormat: string;
  videoCodec: string;
  videoCodecParameterString: string | null;
  audioCodec: string;
  audioCodecParameterString: string | null;
  width: number;
  height: number;
  frameRate: number | 'unknown';
  isVariableFrameRate: boolean | 'unknown';
  bitDepth: number | 'unknown';
  rotation: number | 'unknown';
  hasAudio: boolean;
  isHdr: boolean | 'unknown';
  colorTransfer: string | 'unknown';
  canDecodeVideoTrack: boolean;
  canDecodeAudioTrack: boolean;
}

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

function inferBitDepth(codec: string | null, codecParam: string | null): number | 'unknown' {
  if (!codecParam) return 'unknown';
  const p = codecParam.toLowerCase();
  if (codec === 'vp9' || codec === 'av1') {
    const parts = p.split('.');
    if (parts.length >= 4) {
      const bitPart = parseInt(parts[3], 10);
      if (bitPart === 8 || bitPart === 10 || bitPart === 12) return bitPart;
    }
  }
  if (codec === 'hevc' && (p.startsWith('hvc1.2.') || p.startsWith('hev1.2.'))) {
    return 10;
  }
  if (codec === 'avc' && p.startsWith('avc1.6e')) {
    return 10;
  }
  return 'unknown';
}

function inferHdr(colorSpace: VideoColorSpaceInit | null | undefined): { isHdr: boolean | 'unknown'; colorTransfer: string | 'unknown' } {
  if (!colorSpace || (!colorSpace.transfer && !colorSpace.primaries)) {
    return { isHdr: 'unknown', colorTransfer: 'unknown' };
  }
  const transfer: string = colorSpace.transfer || 'unknown';
  const primaries: string = colorSpace.primaries || 'unknown';
  const isHdr =
    transfer === 'pq' ||
    transfer === 'hlg' ||
    transfer === 'smpte2084' ||
    transfer === 'arib-std-b67' ||
    primaries === 'bt2020';
  return { isHdr, colorTransfer: transfer };
}

export async function inspectVideoFile(file: File | Blob, fileNameOverride?: string): Promise<VideoMetadata> {
  const filename = fileNameOverride || (file instanceof File ? file.name : 'video');
  const extension = getFileExtension(filename);
  const mimeType = file.type || 'application/octet-stream';

  if (!file || file.size === 0) {
    throw new VidCompressorError('INVALID_VIDEO_FILE', `"${filename}" is empty (0 bytes).`);
  }

  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file),
  });

  try {
    const format = await input.getFormat();
    const containerFormat = format.name || 'unknown';
    const videoTrack = await input.getPrimaryVideoTrack();

    if (!videoTrack) {
      throw new VidCompressorError('INVALID_VIDEO_FILE', `"${filename}" does not contain a readable video track.`);
    }

    const durationSeconds = await input.computeDuration().catch(() => 0);
    if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
      throw new VidCompressorError('CORRUPTED_VIDEO', `"${filename}" has zero or unreadable duration.`);
    }

    const [
      vCodec,
      vCodecParam,
      width,
      height,
      rotation,
      colorSpace,
      canDecodeVideoTrack,
      fpsMetrics,
      audioTrack,
    ] = await Promise.all([
      videoTrack.getCodec().catch(() => null),
      videoTrack.getCodecParameterString().catch(() => null),
      videoTrack.getDisplayWidth().catch(() => 0),
      videoTrack.getDisplayHeight().catch(() => 0),
      videoTrack.getRotation().catch(() => 'unknown' as const),
      videoTrack.getColorSpace().catch(() => null),
      videoTrack.canDecode().catch(() => false),
      videoTrack.computeFrameRateMetrics({ targetPacketCount: 64 }).catch(() => null),
      input.getPrimaryAudioTrack().catch(() => null),
    ]);

    if (!width || !height) {
      throw new VidCompressorError('CORRUPTED_VIDEO', `"${filename}" has invalid video dimensions.`);
    }

    let audioCodec = 'none';
    let audioCodecParameterString: string | null = null;
    let canDecodeAudioTrack = true;
    const hasAudio = Boolean(audioTrack);

    if (audioTrack) {
      audioCodec = (await audioTrack.getCodec().catch(() => null)) || 'unknown';
      audioCodecParameterString = await audioTrack.getCodecParameterString().catch(() => null);
      canDecodeAudioTrack = await audioTrack.canDecode().catch(() => false);
    }

    const { isHdr, colorTransfer } = inferHdr(colorSpace);
    const bitDepth = inferBitDepth(vCodec, vCodecParam);

    return {
      filename,
      extension,
      mimeType,
      sizeBytes: file.size,
      durationSeconds,
      containerFormat,
      videoCodec: vCodec || 'unknown',
      videoCodecParameterString: vCodecParam,
      audioCodec,
      audioCodecParameterString,
      width,
      height,
      frameRate: fpsMetrics && Number.isFinite(fpsMetrics.bestGuessFrameRate) ? Math.round(fpsMetrics.bestGuessFrameRate * 100) / 100 : 'unknown',
      isVariableFrameRate: fpsMetrics ? !fpsMetrics.frameRateIsConstant : 'unknown',
      bitDepth,
      rotation: typeof rotation === 'number' ? rotation : 'unknown',
      hasAudio,
      isHdr,
      colorTransfer,
      canDecodeVideoTrack,
      canDecodeAudioTrack,
    };
  } catch (err) {
    if (err instanceof VidCompressorError) throw err;
    if (err instanceof UnsupportedInputFormatError) {
      throw new VidCompressorError('INVALID_VIDEO_FILE', `"${filename}" is not a supported or valid video container.`);
    }
    throw new VidCompressorError(
      'FILE_INSPECTION_FAILED',
      err instanceof Error ? err.message : `Failed to inspect "${filename}".`,
    );
  } finally {
    input.dispose();
  }
}
