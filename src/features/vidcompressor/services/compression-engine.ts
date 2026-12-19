import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  Conversion,
  ConversionCanceledError,
  Input,
  Mp4OutputFormat,
  Output,
  StreamTarget,
  WebMOutputFormat,
  type StreamTargetChunk,
} from 'mediabunny';
import {
  detectBrowserCapabilities,
  type SupportedOutputContainer,
} from '@/shared/browser/capabilities';
import {
  COMPRESSION_PRESETS,
  MAX_IN_MEMORY_OUTPUT_BYTES,
  MAX_VIDEO_INPUT_BYTES,
  STREAM_TARGET_CHUNK_BYTES,
  getValidResolutionChoices,
  isValidResolutionChoice,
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
  outputFileHandle?: FileSystemFileHandle;
  onStage?: (stage: 'preparing' | 'compressing' | 'finalizing') => void;
  onProgress?: (progress: number, processedDuration: number | null) => void;
  onConversionReady?: (conversion: Conversion) => void;
}

export function buildOutputFilename(originalName: string, container: SupportedOutputContainer): string {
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
  const { presetId, targetContainer, resolution, outputFileHandle, onStage, onProgress, onConversionReady } = options;
  const preset = COMPRESSION_PRESETS[presetId];

  onStage?.('preparing');
  onProgress?.(0, 0);

  if (file.size > MAX_VIDEO_INPUT_BYTES) {
    throw new VidCompressorError(
      'FILE_TOO_LARGE',
      `"${file.name}" exceeds the 1 GiB (${MAX_VIDEO_INPUT_BYTES.toLocaleString()} bytes) maximum supported input size.`,
    );
  }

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

  if (!outputFileHandle && file.size > MAX_IN_MEMORY_OUTPUT_BYTES) {
    if (!capabilities.hasFileSystemWritable) {
      const limitMb = Math.round(MAX_IN_MEMORY_OUTPUT_BYTES / (1024 * 1024));
      throw new VidCompressorError(
        'FILE_TOO_LARGE_FOR_MEMORY',
        `Direct file streaming is unavailable in this browser, and "${file.name}" exceeds the ${limitMb} MiB in-memory safety limit.`,
      );
    }
    throw new VidCompressorError(
      'FILE_DESTINATION_UNAVAILABLE',
      `Please choose an output file location before compressing "${file.name}" (> 250 MiB).`,
    );
  }

  const videoCodec = targetContainer === 'webm' ? 'vp9' : 'avc';
  const audioCodec =
    targetContainer === 'webm'
      ? 'opus'
      : capabilities.audioCodecs.aac.encodable
        ? 'aac'
        : 'opus';

  if (resolution !== undefined) {
    if (!isValidResolutionChoice(resolution)) {
      throw new VidCompressorError(
        'INVALID_RESOLUTION',
        `Unknown output resolution "${String(resolution)}".`,
      );
    }
    const validOption = getValidResolutionChoices(metadata.width, metadata.height).find(
      (opt) => opt.id === resolution,
    );
    if (!validOption || !validOption.valid) {
      throw new VidCompressorError(
        'INVALID_RESOLUTION',
        validOption?.reason ||
          `Output resolution "${resolution}" is not valid for ${metadata.width} × ${metadata.height}.`,
      );
    }
  }

  const targetDims = resolveTargetDimensions(
    metadata.width,
    metadata.height,
    presetId,
    resolution,
  );

  if (typeof VideoEncoder !== 'undefined' && typeof VideoEncoder.isConfigSupported === 'function') {
    const isRotatedQuarterTurn =
      targetContainer === 'mp4' && (metadata.rotation === 90 || metadata.rotation === 270);
    const encWidth = isRotatedQuarterTurn ? targetDims.height : targetDims.width;
    const encHeight = isRotatedQuarterTurn ? targetDims.width : targetDims.height;
    const probeCodec =
      targetContainer === 'webm'
        ? 'vp09.00.40.08'
        : Math.max(encWidth, encHeight) > 1280
          ? 'avc1.640028'
          : 'avc1.42001f';
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec: probeCodec,
        width: encWidth,
        height: encHeight,
      });
      if (!support.supported) {
        throw new VidCompressorError(
          'UNSUPPORTED_VIDEO_CODEC',
          `This browser's ${videoCodec.toUpperCase()} encoder does not support ${targetDims.width} × ${targetDims.height}.`,
        );
      }
    } catch (probeErr) {
      if (probeErr instanceof VidCompressorError) throw probeErr;
    }
  }

  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file),
  });

  let writableStream: FileSystemWritableFileStream | null = null;
  let streamFinalized = false;
  let bufferTarget: BufferTarget | null = null;
  let target: BufferTarget | StreamTarget;

  if (outputFileHandle) {
    try {
      writableStream = await outputFileHandle.createWritable();
    } catch {
      input.dispose();
      throw new VidCompressorError(
        'FILE_DESTINATION_UNAVAILABLE',
        'Could not open the selected output file for writing. Permission may have been denied.',
      );
    }
    target = new StreamTarget(
      writableStream as unknown as WritableStream<StreamTargetChunk>,
      { chunked: true, chunkSize: STREAM_TARGET_CHUNK_BYTES },
    );
  } else {
    bufferTarget = new BufferTarget();
    target = bufferTarget;
  }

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
    streamFinalized = true;
    onStage?.('finalizing');

    let buffer: ArrayBuffer | null = null;
    let savedFile: File | undefined;
    let outputSizeBytes = 0;

    if (outputFileHandle) {
      try {
        savedFile = await outputFileHandle.getFile();
        outputSizeBytes = savedFile.size;
      } catch {
        throw new VidCompressorError(
          'DISK_WRITE_FAILED',
          'Output file was written, but the final file could not be verified on disk.',
        );
      }
      if (!savedFile || outputSizeBytes === 0) {
        throw new VidCompressorError('CONVERSION_FAILED', 'Streaming compression produced an empty output file.');
      }
    } else {
      buffer = bufferTarget?.buffer || null;
      if (!buffer || buffer.byteLength === 0) {
        throw new VidCompressorError('CONVERSION_FAILED', 'Compression produced an empty output buffer.');
      }
      outputSizeBytes = buffer.byteLength;
    }

    const outputMime = targetContainer === 'webm' ? 'video/webm' : 'video/mp4';
    const outputFilename = outputFileHandle?.name || buildOutputFilename(file.name, targetContainer);
    const outputBlobForVerify = savedFile ?? new Blob([buffer as ArrayBuffer], { type: outputMime });
    const verifiedOutput = await inspectVideoFile(outputBlobForVerify, outputFilename);

    const originalSizeBytes = file.size;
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
      savedFile,
      outputMode: outputFileHandle ? 'disk-stream' : 'buffer',
      filename: outputFilename,
      mimeType: outputMime,
      originalSizeBytes,
      outputSizeBytes,
      differenceBytes,
      percentReduction,
      isSmaller,
      outputDurationSeconds: verifiedOutput.durationSeconds || lastDuration || metadata.durationSeconds,
      originalWidth: metadata.width,
      originalHeight: metadata.height,
      outputWidth: verifiedOutput.width,
      outputHeight: verifiedOutput.height,
      outputFormat: targetContainer,
      videoCodec: verifiedOutput.videoCodec !== 'unknown' ? verifiedOutput.videoCodec : videoCodec,
      audioCodec: verifiedOutput.hasAudio ? verifiedOutput.audioCodec : 'none',
      warnings,
    };
  } catch (err) {
    if (writableStream && !streamFinalized) {
      await writableStream.abort().catch(() => {});
    }
    if (err instanceof ConversionCanceledError) {
      throw new VidCompressorError('CONVERSION_CANCELED', 'Video compression was canceled.');
    }
    throw toVidCompressorError(err, 'CONVERSION_FAILED', 'Video compression failed.');
  } finally {
    input.dispose();
  }
}
