import type { BrowserCapabilities, SupportedOutputContainer } from '@/shared/browser/capabilities';
import type { VideoMetadata } from '@/features/vidcompressor/services/video-inspector';
import type { CompressionPresetId, ResolutionChoice } from '@/features/vidcompressor/config/presets';
import type { VidCompressorErrorCode } from '@/features/vidcompressor/model/errors';
import type { CompatibilityAssessment } from '@/features/vidcompressor/services/compatibility';

export type JobStatus =
  | 'idle'
  | 'inspecting'
  | 'ready'
  | 'preparing'
  | 'compressing'
  | 'finalizing'
  | 'completed'
  | 'canceled'
  | 'failed'
  | 'unsupported';

export interface CompressionOutputSummary {
  buffer: ArrayBuffer | null;
  savedFile?: File;
  outputMode: 'buffer' | 'disk-stream';
  filename: string;
  mimeType: string;
  originalSizeBytes: number;
  outputSizeBytes: number;
  differenceBytes: number;
  percentReduction: number;
  isSmaller: boolean;
  outputDurationSeconds: number;
  originalWidth: number;
  originalHeight: number;
  outputWidth: number;
  outputHeight: number;
  outputFormat: SupportedOutputContainer;
  videoCodec: string;
  audioCodec: string;
  warnings: string[];
}

export type WorkerRequest =
  | {
      type: 'CHECK_CAPABILITIES';
      operationId: string;
    }
  | {
      type: 'INSPECT_VIDEO';
      operationId: string;
      file: File;
      targetContainer?: SupportedOutputContainer;
    }
  | {
      type: 'START_COMPRESSION';
      operationId: string;
      file: File;
      presetId: CompressionPresetId;
      targetContainer: SupportedOutputContainer;
      resolution?: ResolutionChoice;
      outputFileHandle?: FileSystemFileHandle;
    }
  | {
      type: 'CANCEL_COMPRESSION';
      operationId: string;
    };

export type WorkerResponse =
  | {
      type: 'CAPABILITIES_RESULT';
      operationId: string;
      status: 'ready' | 'unsupported';
      capabilities: BrowserCapabilities;
    }
  | {
      type: 'INSPECT_PROGRESS';
      operationId: string;
      status: 'inspecting';
      progress: number;
    }
  | {
      type: 'INSPECT_RESULT';
      operationId: string;
      status: 'ready' | 'unsupported';
      metadata: VideoMetadata;
      compatibility: CompatibilityAssessment;
    }
  | {
      type: 'COMPRESSION_PROGRESS';
      operationId: string;
      status: 'preparing' | 'compressing' | 'finalizing';
      progress: number;
      processedDuration: number | null;
    }
  | {
      type: 'COMPRESSION_RESULT';
      operationId: string;
      status: 'completed';
      progress: 100;
      processedDuration: number;
      output: CompressionOutputSummary;
    }
  | {
      type: 'JOB_CANCELED';
      operationId: string;
      status: 'canceled';
      progress: number;
    }
  | {
      type: 'JOB_ERROR';
      operationId: string;
      status: 'failed' | 'unsupported';
      progress: number;
      errorCode: VidCompressorErrorCode;
      errorMessage: string;
    };
