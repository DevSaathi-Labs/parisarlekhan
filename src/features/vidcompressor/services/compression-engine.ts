import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  Conversion,
  ConversionCanceledError,
  Input,
  Mp4OutputFormat,
  Output,
  WebMOutputFormat,
} from 'mediabunny';
import {
  detectBrowserCapabilities,
  type SupportedOutputContainer,
} from '@/shared/browser/capabilities';
import {
  COMPRESSION_PRESETS,
  MAX_IN_MEMORY_OUTPUT_BYTES,
  resolveTargetDimensions,
  type CompressionPresetId,
  type ResolutionChoice,
} from '@/features/vidcompressor/config/presets';
import { VidCompressorError, toVidCompressorError } from '@/features/vidcompressor/model/errors';
import { assessCompatibility } from '@/features/vidcompressor/services/compatibility';
import { inspectVideoFile } from '@/features/vidcompressor/services/video-inspector';
import type { CompressionOutputSummary } from '@/features/vidcompressor/model/worker-protocol';

export interface CompressionExecutionOptions {
  presetId: CompressionPresetId;
  targetContainer: SupportedOutputContainer;
  resolution?: ResolutionChoice;
  onStage?: (stage: 'preparing' | 'compressing' | 'finalizing') => void;
  onProgress?: (progress: number, processedDuration: number | null) => void;
  onConversionReady?: (conversion: Conversion) => void;
}

function buildOutputFilename(originalName: string, container: SupportedOutputContainer): string {
  const rawStem = originalName.replace(/\.[^.]+$/, '');
  const sanitized = rawStem
    .replace(/[\u0000-\u001f<>:"/\\|?*]+/g, '_')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 120);
  const stem = sanitized || 'video';
  return `${stem}_compressed.${container}`;
}

export async function runVideoCompression(
  file: File,
  options: CompressionExecutionOptions,
): Promise<CompressionOutputSummary> {
  const { presetId, targetContainer, resolution, onStage, onProgress, onConversionReady } = options;
  const preset = COMPRESSION_PRESETS[presetId];

  onStage?.('preparing');
  onProgress?.(0, 0);

  const [capabilities, metadata] = await Promise.all([
    detectBrowserCapabilities(),
    inspectVideoFile(file),
  ]);

  const compatibility = assessCompatibility(metadata, capabilities, targetContainer);
  if (!compatibility.isCompatible) {
    throw new VidCompressorError(
      compatibility.blockingCode || 'UNSUPPORTED_BROWSER',
      compatibility.blockingReason || 'Selected video or output format is not supported in this browser.',
    );
  }

  if (!capabilities.hasFileSystemWritable && file.size > MAX_IN_MEMORY_OUTPUT_BYTES) {
    const limitMb = Math.round(MAX_IN_MEMORY_OUTPUT_BYTES / (1024 * 1024));
    throw new VidCompressorError(
      'FILE_TOO_LARGE_FOR_MEMORY',
      `Direct file streaming is unavailable in this browser, and "${file.name}" exceeds the ${limitMb} MiB in-memory safety limit.`,
    );
  }

  const videoCodec = targetContainer === 'webm' ? 'vp9' : 'avc';
  const audioCodec =
    targetContainer === 'webm'
      ? 'opus'
      : capabilities.audioCodecs.aac.encodable
        ? 'aac'
        : 'opus';

  const targetDims = resolveTargetDimensions(
    metadata.width,
    metadata.height,
    presetId,
    resolution,
  );

  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file),
  });
  const target = new BufferTarget();
  const outputFormat = targetContainer === 'webm' ? new WebMOutputFormat() : new Mp4OutputFormat();
  const output = new Output({ format: outputFormat, target });

  try {
    const conversion = await Conversion.init({
      input,
      output,
      showWarnings: false,
      video: {
        codec: videoCodec,
        bitrate: preset.videoQuality,
        ...(targetDims.scaled
          ? {
              width: targetDims.width,
              height: targetDims.height,
              fit: 'contain',
            }
          : {}),
      },
      audio: metadata.hasAudio
        ? {
            codec: audioCodec,
            bitrate: preset.audioQuality,
          }
        : undefined,
    });

    if (!conversion.isValid || conversion.discardedTracks.length > 0) {
      const reasons = conversion.discardedTracks
        .map((d) => `${d.track.type}: ${d.reason}`)
        .join('; ');
      throw new VidCompressorError(
        'CONVERSION_INVALID_TRACKS',
        reasons
          ? `Cannot compress without silently discarding tracks (${reasons}).`
          : 'The selected conversion configuration is invalid for this input.',
      );
    }

    onConversionReady?.(conversion);
    onStage?.('compressing');

    let lastDuration = 0;
    conversion.onProgress = (progress, processedTime) => {
      lastDuration = processedTime;
      const pct = Math.max(1, Math.min(99, Math.round(progress * 99)));
      onProgress?.(pct, processedTime);
    };

    await conversion.execute();
    onStage?.('finalizing');

    const buffer = target.buffer;
    if (!buffer || buffer.byteLength === 0) {
      throw new VidCompressorError('CONVERSION_FAILED', 'Compression produced an empty output buffer.');
    }

    const originalSizeBytes = file.size;
    const outputSizeBytes = buffer.byteLength;
    const differenceBytes = originalSizeBytes - outputSizeBytes;
    const isSmaller = outputSizeBytes < originalSizeBytes;
    const percentReduction =
      originalSizeBytes > 0 && isSmaller
        ? Math.round((differenceBytes / originalSizeBytes) * 1000) / 10
        : 0;

    const warnings = [...compatibility.warnings];
    if (!isSmaller) {
      warnings.push(
        'Output size is equal to or larger than the original file. Consider choosing "Smaller File" or keeping the original.',
      );
    }

    return {
      buffer,
      filename: buildOutputFilename(file.name, targetContainer),
      mimeType: targetContainer === 'webm' ? 'video/webm' : 'video/mp4',
      originalSizeBytes,
      outputSizeBytes,
      differenceBytes,
      percentReduction,
      isSmaller,
      outputDurationSeconds: lastDuration || metadata.durationSeconds,
      outputWidth: targetDims.width,
      outputHeight: targetDims.height,
      outputFormat: targetContainer,
      videoCodec,
      audioCodec: metadata.hasAudio ? audioCodec : 'none',
      warnings,
    };
  } catch (err) {
    if (err instanceof ConversionCanceledError) {
      throw new VidCompressorError('CONVERSION_CANCELED', 'Video compression was canceled.');
    }
    throw toVidCompressorError(err, 'CONVERSION_FAILED', 'Video compression failed.');
  } finally {
    input.dispose();
  }
}
