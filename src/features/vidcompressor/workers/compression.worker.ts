/// <reference lib="webworker" />

import type { Conversion } from 'mediabunny';
import { detectBrowserCapabilities } from '@/shared/browser/capabilities';
import { inspectVideoFile } from '@/features/vidcompressor/services/video-inspector';
import { assessCompatibility } from '@/features/vidcompressor/services/compatibility';
import { runVideoCompression } from '@/features/vidcompressor/services/compression-engine';
import { toVidCompressorError } from '@/features/vidcompressor/model/errors';
import type { WorkerRequest, WorkerResponse } from '@/features/vidcompressor/model/worker-protocol';

let activeOperationId: string | null = null;
let activeConversion: Conversion | null = null;
let canceledOperationId: string | null = null;

function post(msg: WorkerResponse, transfer?: Transferable[]) {
  if (transfer && transfer.length > 0) {
    self.postMessage(msg, transfer);
  } else {
    self.postMessage(msg);
  }
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  if (event.origin && event.origin !== self.location.origin) {
    return;
  }
  const req = event.data;
  if (!req || typeof req !== 'object') return;
  if (typeof req.operationId !== 'string' || req.operationId.length === 0) return;

  if (req.type === 'CHECK_CAPABILITIES') {
    const capabilities = await detectBrowserCapabilities();
    post({
      type: 'CAPABILITIES_RESULT',
      operationId: req.operationId,
      status: capabilities.supported ? 'ready' : 'unsupported',
      capabilities,
    });
    return;
  }

  if (req.type === 'CANCEL_COMPRESSION') {
    if (activeOperationId === req.operationId) {
      canceledOperationId = req.operationId;
      if (activeConversion) {
        await activeConversion.cancel().catch(() => {});
      } else {
        post({
          type: 'JOB_CANCELED',
          operationId: req.operationId,
          status: 'canceled',
          progress: 0,
        });
        activeOperationId = null;
        canceledOperationId = null;
      }
    }
    return;
  }

  if (req.type === 'INSPECT_VIDEO') {
    if (!req.file || typeof req.file !== 'object') {
      post({
        type: 'JOB_ERROR',
        operationId: req.operationId,
        status: 'failed',
        progress: 0,
        errorCode: 'FILE_INSPECTION_FAILED',
        errorMessage: 'A valid video file is required for inspection.',
      });
      return;
    }
    post({
      type: 'INSPECT_PROGRESS',
      operationId: req.operationId,
      status: 'inspecting',
      progress: 10,
    });
    try {
      const [capabilities, metadata] = await Promise.all([
        detectBrowserCapabilities(),
        inspectVideoFile(req.file),
      ]);
      const target = req.targetContainer || (capabilities.supportedOutputs.mp4 ? 'mp4' : 'webm');
      const compatibility = assessCompatibility(metadata, capabilities, target);
      post({
        type: 'INSPECT_RESULT',
        operationId: req.operationId,
        status: compatibility.isCompatible ? 'ready' : 'unsupported',
        metadata,
        compatibility,
      });
    } catch (err) {
      const vcErr = toVidCompressorError(err, 'FILE_INSPECTION_FAILED', 'Failed to inspect video.');
      post({
        type: 'JOB_ERROR',
        operationId: req.operationId,
        status: 'failed',
        progress: 0,
        errorCode: vcErr.code,
        errorMessage: vcErr.message,
      });
    }
    return;
  }

  if (req.type === 'START_COMPRESSION') {
    if (!req.file || typeof req.file !== 'object' || typeof req.presetId !== 'string' || typeof req.targetContainer !== 'string') {
      post({
        type: 'JOB_ERROR',
        operationId: req.operationId,
        status: 'failed',
        progress: 0,
        errorCode: 'CONVERSION_FAILED',
        errorMessage: 'Invalid compression request payload.',
      });
      return;
    }
    if (activeOperationId !== null) {
      post({
        type: 'JOB_ERROR',
        operationId: req.operationId,
        status: 'failed',
        progress: 0,
        errorCode: 'JOB_ALREADY_RUNNING',
        errorMessage: 'Another video compression job is already running.',
      });
      return;
    }

    activeOperationId = req.operationId;
    canceledOperationId = null;

    try {
      const output = await runVideoCompression(req.file, {
        presetId: req.presetId,
        targetContainer: req.targetContainer,
        resolution: req.resolution,
        outputFileHandle: req.outputFileHandle,
        onStage: (stage) => {
          if (canceledOperationId === req.operationId) {
        post({
          type: 'JOB_CANCELED',
          operationId: req.operationId,
          status: 'canceled',
          progress: 0,
        });
        return;
      }
          post({
            type: 'COMPRESSION_PROGRESS',
            operationId: req.operationId,
            status: stage,
            progress: stage === 'finalizing' ? 99 : 0,
            processedDuration: null,
          });
        },
        onProgress: (progress, processedDuration) => {
          if (canceledOperationId === req.operationId) {
        post({
          type: 'JOB_CANCELED',
          operationId: req.operationId,
          status: 'canceled',
          progress: 0,
        });
        return;
      }
          post({
            type: 'COMPRESSION_PROGRESS',
            operationId: req.operationId,
            status: 'compressing',
            progress,
            processedDuration,
          });
        },
        onConversionReady: (conv) => {
          activeConversion = conv;
        },
      });

      if (canceledOperationId === req.operationId) {
        post({
          type: 'JOB_CANCELED',
          operationId: req.operationId,
          status: 'canceled',
          progress: 0,
        });
        return;
      }

      post(
        {
          type: 'COMPRESSION_RESULT',
          operationId: req.operationId,
          status: 'completed',
          progress: 100,
          processedDuration: output.outputDurationSeconds,
          output,
        },
        output.buffer ? [output.buffer] : undefined,
      );
    } catch (err) {
      const vcErr = toVidCompressorError(err, 'CONVERSION_FAILED');
      if (vcErr.code === 'CONVERSION_CANCELED' || canceledOperationId === req.operationId) {
        post({
          type: 'JOB_CANCELED',
          operationId: req.operationId,
          status: 'canceled',
          progress: 0,
        });
      } else {
        const isUnsupported = vcErr.code.startsWith('UNSUPPORTED_');
        post({
          type: 'JOB_ERROR',
          operationId: req.operationId,
          status: isUnsupported ? 'unsupported' : 'failed',
          progress: 0,
          errorCode: vcErr.code,
          errorMessage: vcErr.message,
        });
      }
    } finally {
      activeOperationId = null;
      activeConversion = null;
      canceledOperationId = null;
    }
  }
};
