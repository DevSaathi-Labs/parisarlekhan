'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { BrowserCapabilities, SupportedOutputContainer } from '@/shared/browser/capabilities';
import type { CompressionPresetId, ResolutionChoice } from '@/features/vidcompressor/config/presets';
import type { VideoMetadata } from '@/features/vidcompressor/services/video-inspector';
import type { CompatibilityAssessment } from '@/features/vidcompressor/services/compatibility';
import type {
  CompressionOutputSummary,
  JobStatus,
  WorkerRequest,
  WorkerResponse,
} from '@/features/vidcompressor/model/worker-protocol';
import type { VidCompressorErrorCode } from '@/features/vidcompressor/model/errors';

export interface CompressorWorkerState {
  status: JobStatus;
  progress: number;
  processedDuration: number | null;
  capabilities: BrowserCapabilities | null;
  metadata: VideoMetadata | null;
  compatibility: CompatibilityAssessment | null;
  output: CompressionOutputSummary | null;
  errorCode: VidCompressorErrorCode | null;
  errorMessage: string | null;
}

const INITIAL_STATE: CompressorWorkerState = {
  status: 'idle',
  progress: 0,
  processedDuration: null,
  capabilities: null,
  metadata: null,
  compatibility: null,
  output: null,
  errorCode: null,
  errorMessage: null,
};

export function useCompressorWorker() {
  const [state, setState] = useState<CompressorWorkerState>(INITIAL_STATE);
  const workerRef = useRef<Worker | null>(null);
  const activeOpIdRef = useRef<string | null>(null);

  const ensureWorker = useCallback((): Worker | null => {
    if (workerRef.current) return workerRef.current;
    if (typeof Worker === 'undefined') {
      setState((prev) => ({
        ...prev,
        status: 'unsupported',
        errorCode: 'WORKER_INITIALIZATION_FAILED',
        errorMessage: 'Web Workers are not supported in this environment.',
      }));
      return null;
    }
    try {
      const worker = new Worker(new URL('../workers/compression.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const msg = event.data;
        if (!msg || msg.operationId !== activeOpIdRef.current) return;
        if (msg.type === 'CAPABILITIES_RESULT') {
          const hasSaveFilePicker =
            typeof window !== 'undefined' &&
            typeof (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker === 'function';
          const supportsDirectDiskStreaming =
            msg.capabilities.hasFileSystemWritable && hasSaveFilePicker;
          setState((prev) => ({
            ...prev,
            status: msg.status,
            capabilities: {
              ...msg.capabilities,
              hasSaveFilePicker,
              supportsDirectDiskStreaming,
            },
            errorCode: msg.capabilities.supported ? null : 'UNSUPPORTED_BROWSER',
            errorMessage: msg.capabilities.unsupportedReason,
          }));
        } else if (msg.type === 'INSPECT_PROGRESS') {
          setState((prev) => ({ ...prev, status: 'inspecting', progress: msg.progress }));
        } else if (msg.type === 'INSPECT_RESULT') {
          setState((prev) => ({
            ...prev,
            status: msg.status,
            metadata: msg.metadata,
            compatibility: msg.compatibility,
            errorCode: msg.compatibility.blockingCode,
            errorMessage: msg.compatibility.blockingReason,
          }));
        } else if (msg.type === 'COMPRESSION_PROGRESS') {
          setState((prev) => ({
            ...prev,
            status: msg.status,
            progress: msg.progress,
            processedDuration: msg.processedDuration ?? prev.processedDuration,
          }));
        } else if (msg.type === 'COMPRESSION_RESULT') {
          setState((prev) => ({
            ...prev,
            status: 'completed',
            progress: 100,
            processedDuration: msg.processedDuration,
            output: msg.output,
          }));
        } else if (msg.type === 'JOB_CANCELED') {
          setState((prev) => ({ ...prev, status: 'canceled', progress: 0 }));
        } else if (msg.type === 'JOB_ERROR') {
          setState((prev) => ({
            ...prev,
            status: msg.status,
            progress: 0,
            errorCode: msg.errorCode,
            errorMessage: msg.errorMessage,
          }));
        }
      };
      worker.onerror = () => {
        worker.terminate();
        workerRef.current = null;
        activeOpIdRef.current = null;
        setState((prev) => ({
          ...prev,
          status: 'failed',
          progress: 0,
          errorCode: 'WORKER_INITIALIZATION_FAILED',
          errorMessage: 'The video processing worker encountered an unexpected error.',
        }));
      };
      worker.onmessageerror = () => {
        worker.terminate();
        workerRef.current = null;
        activeOpIdRef.current = null;
        setState((prev) => ({
          ...prev,
          status: 'failed',
          progress: 0,
          errorCode: 'WORKER_INITIALIZATION_FAILED',
          errorMessage: 'Failed to read a response from the video processing worker.',
        }));
      };
      workerRef.current = worker;
      return worker;
    } catch {
      setState((prev) => ({
        ...prev,
        status: 'failed',
        errorCode: 'WORKER_INITIALIZATION_FAILED',
        errorMessage: 'Failed to initialize the video compression worker.',
      }));
      return null;
    }
  }, []);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const send = useCallback(
    (req: WorkerRequest) => {
      const worker = ensureWorker();
      if (!worker) return;
      activeOpIdRef.current = req.operationId;
      worker.postMessage(req);
    },
    [ensureWorker],
  );

  const checkCapabilities = useCallback(() => {
    send({ type: 'CHECK_CAPABILITIES', operationId: `cap-${Date.now()}` });
  }, [send]);

  const inspectFile = useCallback(
    (file: File, targetContainer?: SupportedOutputContainer) => {
      setState((prev) => ({
        ...prev,
        status: 'inspecting',
        output: null,
        errorCode: null,
        errorMessage: null,
      }));
      send({ type: 'INSPECT_VIDEO', operationId: `ins-${Date.now()}`, file, targetContainer });
    },
    [send],
  );

  const startCompression = useCallback(
    (
      file: File,
      presetId: CompressionPresetId,
      targetContainer: SupportedOutputContainer,
      resolution?: ResolutionChoice,
      outputFileHandle?: FileSystemFileHandle,
    ) => {
      setState((prev) => ({
        ...prev,
        status: 'preparing',
        progress: 0,
        processedDuration: null,
        output: null,
        errorCode: null,
        errorMessage: null,
      }));
      send({
        type: 'START_COMPRESSION',
        operationId: `cmp-${Date.now()}`,
        file,
        presetId,
        targetContainer,
        resolution,
        outputFileHandle,
      });
    },
    [send],
  );

  const cancelCompression = useCallback(() => {
    const opId = activeOpIdRef.current;
    if (opId && workerRef.current) {
      workerRef.current.postMessage({ type: 'CANCEL_COMPRESSION', operationId: opId });
    }
  }, []);

  const reset = useCallback(() => {
    activeOpIdRef.current = null;
    setState((prev) => ({
      ...INITIAL_STATE,
      capabilities: prev.capabilities,
      status: prev.capabilities?.supported === false ? 'unsupported' : 'idle',
    }));
  }, []);

  return {
    state,
    checkCapabilities,
    inspectFile,
    startCompression,
    cancelCompression,
    reset,
  };
}
