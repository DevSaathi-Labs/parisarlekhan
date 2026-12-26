'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import { evaluateMemoryGuard } from '@/utils/memory-guard.js';

/**
 * Reusable hook managing single-job concurrency, AbortController cancellation,
 * synchronous double-click protection, memory-guard evaluation, worker crash
 * single-retry, and 0-100 progress state.
 *
 * @param {string} jobName
 */
export function useOperationRunner(jobName) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'processing' | 'cancelling' | 'completed' | 'error'
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [errorId, setErrorId] = useState(null);
  const [memoryWarning, setMemoryWarning] = useState(null);
  const [lowMemoryMode, setLowMemoryMode] = useState(false);
  const [result, setResult] = useState(null);
  const abortControllerRef = useRef(null);
  const runIdRef = useRef(0);
  const runningRef = useRef(false);
  const lowMemoryModeRef = useRef(false);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      runningRef.current = false;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  const cancel = useCallback(() => {
    if (abortControllerRef.current) {
      setStatus('cancelling');
      const controller = abortControllerRef.current;
      abortControllerRef.current = null;
      controller.abort();
    }
  }, []);

  const checkMemory = useCallback(
    (files) => {
      const mem = evaluateMemoryGuard(files, jobName);
      lowMemoryModeRef.current = mem.lowMemoryMode;
      setLowMemoryMode(mem.lowMemoryMode);
      setMemoryWarning(mem.warning);
      return mem;
    },
    [jobName]
  );

  const run = useCallback(
    async (taskFn) => {
      // Synchronous guard prevents rapid double-clicks within the same React commit
      if (runningRef.current) return null;
      runningRef.current = true;
      const currentRunId = ++runIdRef.current;
      setError(null);
      setErrorId(null);
      setProgress(0);
      setStatus('processing');

      try {
        concurrencyGuard.acquire(jobName);
      } catch (guardErr) {
        runningRef.current = false;
        if (currentRunId === runIdRef.current) {
          setError(guardErr.userMessage || guardErr.message);
          setErrorId(guardErr.errorId || 'ERR_CONCURRENCY');
          setStatus('error');
        }
        return null;
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsProcessing(true);

      const executeAttempt = () =>
        taskFn({
          signal: controller.signal,
          lowMemoryMode: lowMemoryModeRef.current,
          onProgress: (p) => {
            if (currentRunId !== runIdRef.current || controller.signal.aborted) return;
            const pct = typeof p === 'number' ? p : p?.percent ?? 0;
            setProgress(pct);
          },
        });

      try {
        let output;
        try {
          output = await executeAttempt();
        } catch (firstErr) {
          // Retry once automatically if a background worker crashed
          if (firstErr?.diagnosticCode === 'ERR_WORKER_CRASH' && !controller.signal.aborted) {
            if (currentRunId === runIdRef.current) setProgress(0);
            output = await executeAttempt();
          } else {
            throw firstErr;
          }
        }
        if (currentRunId !== runIdRef.current || controller.signal.aborted) {
          return null;
        }
        setResult(output);
        setStatus('completed');
        return output;
      } catch (err) {
        if (currentRunId !== runIdRef.current) {
          return null;
        }
        if (
          err?.category === 'CANCELLATION' ||
          err?.diagnosticCode === 'ERR_CANCELLED' ||
          controller.signal.aborted
        ) {
          setError('Operation cancelled.');
          setErrorId(null);
          setStatus('idle');
        } else {
          setError(err?.userMessage || err?.message || 'Operation failed.');
          setErrorId(err?.errorId || err?.diagnosticCode || `ERR-${jobName.toUpperCase()}`);
          setStatus('error');
        }
        return null;
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        concurrencyGuard.release(jobName);
        if (currentRunId === runIdRef.current) {
          runningRef.current = false;
          setIsProcessing(false);
        }
      }
    },
    [jobName]
  );

  const reset = useCallback(() => {
    runIdRef.current += 1;
    runningRef.current = false;
    cancel();
    lowMemoryModeRef.current = false;
    setIsProcessing(false);
    setStatus('idle');
    setResult(null);
    setError(null);
    setErrorId(null);
    setMemoryWarning(null);
    setLowMemoryMode(false);
    setProgress(0);
  }, [cancel]);

  return {
    status,
    isProcessing,
    progress,
    error,
    errorId,
    setError,
    memoryWarning,
    lowMemoryMode,
    checkMemory,
    result,
    setResult,
    run,
    cancel,
    reset,
  };
}
