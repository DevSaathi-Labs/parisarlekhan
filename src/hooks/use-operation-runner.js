'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import { evaluateMemoryGuard } from '@/utils/memory-guard.js';

/**
 * Reusable hook managing single-job concurrency, AbortController cancellation,
 * memory-guard evaluation, worker crash single-retry, and 0-100 progress state.
 *
 * @param {string} jobName
 */
export function useOperationRunner(jobName) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [errorId, setErrorId] = useState(null);
  const [memoryWarning, setMemoryWarning] = useState(null);
  const [lowMemoryMode, setLowMemoryMode] = useState(false);
  const [result, setResult] = useState(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const cancel = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const checkMemory = useCallback(
    (files) => {
      const mem = evaluateMemoryGuard(files, jobName);
      setLowMemoryMode(mem.lowMemoryMode);
      setMemoryWarning(mem.warning);
      return mem;
    },
    [jobName]
  );

  const run = useCallback(
    async (taskFn) => {
      if (isProcessing) return null;
      setError(null);
      setErrorId(null);
      setProgress(0);

      try {
        concurrencyGuard.acquire(jobName);
      } catch (guardErr) {
        setError(guardErr.userMessage || guardErr.message);
        setErrorId(guardErr.errorId || 'ERR_CONCURRENCY');
        return null;
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsProcessing(true);

      const executeAttempt = () =>
        taskFn({
          signal: controller.signal,
          lowMemoryMode,
          onProgress: (p) => {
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
            setProgress(0);
            output = await executeAttempt();
          } else {
            throw firstErr;
          }
        }
        setResult(output);
        return output;
      } catch (err) {
        if (err?.category === 'CANCELLATION' || err?.diagnosticCode === 'ERR_CANCELLED') {
          setError('Operation cancelled.');
          setErrorId(null);
        } else {
          setError(err?.userMessage || err?.message || 'Operation failed.');
          setErrorId(err?.errorId || err?.diagnosticCode || `ERR-${jobName.toUpperCase()}`);
        }
        return null;
      } finally {
        abortControllerRef.current = null;
        concurrencyGuard.release(jobName);
        setIsProcessing(false);
      }
    },
    [isProcessing, jobName, lowMemoryMode]
  );

  const reset = useCallback(() => {
    cancel();
    setResult(null);
    setError(null);
    setErrorId(null);
    setMemoryWarning(null);
    setLowMemoryMode(false);
    setProgress(0);
  }, [cancel]);

  return {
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
