/**
 * @fileoverview Managed Web Worker pool with transferable ArrayBuffer support,
 * typed message protocol ({ id, op, payload } -> progress | result | error),
 * AbortController cancellation (terminate & recycle), timeout & crash recovery,
 * and idle pre-warming.
 */

import { AppError } from '@/utils/error-model.js';

/**
 * Computes optimal worker pool size: min(navigator.hardwareConcurrency - 1, 4), at least 1.
 * @returns {number}
 */
export function getPoolSize() {
  if (typeof navigator === 'undefined') return 1;
  const cores = Number(navigator.hardwareConcurrency) || 2;
  return Math.max(1, Math.min(cores - 1, 4));
}

/**
 * Creates an isolated worker pool for a given module worker factory.
 *
 * @param {() => Worker} createWorker
 * @param {{ maxSize?: number, name?: string }} [options]
 */
export function createWorkerPool(createWorker, options = {}) {
  const maxSize = options.maxSize || getPoolSize();
  const poolName = options.name || 'worker-pool';

  /** @type {Array<{ worker: Worker, busy: boolean, currentTask: any }>} */
  const slots = [];
  /** @type {Array<any>} */
  const queue = [];

  let nextId = 1;

  function detachAndTerminateWorker(slot) {
    const idx = slots.indexOf(slot);
    if (idx !== -1) slots.splice(idx, 1);
    const worker = slot.worker;
    if (!worker) return;
    try {
      worker.onmessage = null;
      worker.onerror = null;
      worker.onmessageerror = null;
      worker.terminate();
    } catch {
      // ignore teardown errors
    }
  }

  function cleanupTask(slot, task) {
    if (slot) {
      slot.busy = false;
      slot.currentTask = null;
    }
    if (task.timeoutHandle) {
      clearTimeout(task.timeoutHandle);
      task.timeoutHandle = null;
    }
    if (task.signal && task.abortListener) {
      task.signal.removeEventListener('abort', task.abortListener);
      task.abortListener = null;
    }
  }

  function spawnSlot() {
    const worker = createWorker();
    const slot = { worker, busy: false, currentTask: null };

    worker.onmessage = (event) => {
      const msg = event.data;
      if (!msg || !slot.currentTask || msg.id !== slot.currentTask.id) return;

      const task = slot.currentTask;

      if (msg.type === 'progress') {
        if (typeof task.onProgress === 'function') {
          try {
            task.onProgress(msg.percent, msg.detail);
          } catch {
            // ignore progress listener errors
          }
        }
        return;
      }

      // Task completed (result or error)
      cleanupTask(slot, task);

      if (msg.type === 'result') {
        task.resolve(msg.data);
      } else if (msg.type === 'error') {
        const errInfo = msg.error || {};
        task.reject(
          new AppError({
            category: errInfo.category || 'PROCESSING',
            userMessage: errInfo.userMessage || 'Worker processing failed.',
            diagnosticCode: errInfo.diagnosticCode || 'ERR_WORKER_FAILED',
          })
        );
      }

      pumpQueue();
    };

    worker.onmessageerror = () => {
      const task = slot.currentTask;
      detachAndTerminateWorker(slot);
      if (task) {
        cleanupTask(slot, task);
        task.reject(
          AppError.processing(
            `Failed to read response from the ${poolName} background worker.`,
            'ERR_WORKER_MESSAGE_ERROR'
          )
        );
      }
      pumpQueue();
    };

    worker.onerror = (errEvent) => {
      const task = slot.currentTask;
      // Remove crashed worker slot so a fresh one is spawned
      detachAndTerminateWorker(slot);

      if (task) {
        cleanupTask(slot, task);
        const canRetryInPool = task.retriesLeft > 0 && (!task.transfer || task.transfer.length === 0);
        if (canRetryInPool) {
          task.retriesLeft -= 1;
          queue.unshift(task);
          pumpQueue();
          return;
        }
        task.reject(
          AppError.processing(
            errEvent?.message || 'An unexpected error occurred in the background worker.',
            'ERR_WORKER_CRASH'
          )
        );
      }
      pumpQueue();
    };

    slots.push(slot);
    return slot;
  }

  function dispatchToSlot(slot, task) {
    // Detach any queued-state abort listener before attaching the active-slot abort listener
    if (task.signal && task.abortListener) {
      task.signal.removeEventListener('abort', task.abortListener);
      task.abortListener = null;
    }

    if (task.signal?.aborted) {
      task.reject(AppError.cancellation('Operation was cancelled.'));
      pumpQueue();
      return;
    }

    slot.busy = true;
    slot.currentTask = task;

    if (task.timeoutMs > 0) {
      task.timeoutHandle = setTimeout(() => {
        detachAndTerminateWorker(slot);
        cleanupTask(slot, task);
        task.reject(
          AppError.processing(
            `The operation timed out after ${Math.round(task.timeoutMs / 1000)}s. Please try a smaller file or low-memory mode.`,
            'ERR_WORKER_TIMEOUT'
          )
        );
        pumpQueue();
      }, task.timeoutMs);
    }

    if (task.signal) {
      const onActiveAbort = () => {
        // Clear timeout handle, detach listeners, terminate, and recycle immediately on abort
        cleanupTask(slot, task);
        detachAndTerminateWorker(slot);
        task.reject(AppError.cancellation('Operation was cancelled.'));
        pumpQueue();
      };
      task.abortListener = onActiveAbort;
      task.signal.addEventListener('abort', onActiveAbort, { once: true });
    }

    try {
      slot.worker.postMessage(
        { id: task.id, op: task.op, payload: task.payload },
        task.transfer || []
      );
    } catch (err) {
      cleanupTask(slot, task);
      task.reject(AppError.processing(`Failed to dispatch ${poolName} task.`, 'ERR_WORKER_POST', err));
      pumpQueue();
    }
  }

  function pumpQueue() {
    if (queue.length === 0) return;

    let idleSlot = slots.find((s) => !s.busy);
    if (!idleSlot && slots.length < maxSize) {
      idleSlot = spawnSlot();
    }
    if (!idleSlot) return;

    const nextTask = queue.shift();
    if (nextTask.signal?.aborted) {
      if (nextTask.signal && nextTask.abortListener) {
        nextTask.signal.removeEventListener('abort', nextTask.abortListener);
        nextTask.abortListener = null;
      }
      nextTask.reject(AppError.cancellation('Operation was cancelled.'));
      pumpQueue();
      return;
    }

    dispatchToSlot(idleSlot, nextTask);
  }

  return {
    /**
     * Executes an operation on the worker pool.
     * @template T
     * @param {string} op
     * @param {any} payload
     * @param {{ transfer?: Transferable[], signal?: AbortSignal, onProgress?: (percent: number, detail?: any) => void, timeoutMs?: number, retries?: number }} [opts]
     * @returns {Promise<T>}
     */
    run(op, payload, opts = {}) {
      const { transfer = [], signal, onProgress, timeoutMs = 120_000, retries = 1 } = opts;

      if (signal?.aborted) {
        return Promise.reject(AppError.cancellation('Operation was cancelled.'));
      }

      return new Promise((resolve, reject) => {
        const task = {
          id: nextId++,
          op,
          payload,
          transfer,
          signal,
          onProgress,
          timeoutMs,
          retriesLeft: retries,
          timeoutHandle: null,
          resolve,
          reject,
          abortListener: null,
        };

        let idleSlot = slots.find((s) => !s.busy);
        if (!idleSlot && slots.length < maxSize) {
          idleSlot = spawnSlot();
        }

        if (idleSlot) {
          dispatchToSlot(idleSlot, task);
        } else {
          if (signal) {
            const onQueuedAbort = () => {
              const qIdx = queue.indexOf(task);
              if (qIdx !== -1) queue.splice(qIdx, 1);
              task.abortListener = null;
              reject(AppError.cancellation('Operation was cancelled.'));
            };
            signal.addEventListener('abort', onQueuedAbort, { once: true });
            task.abortListener = onQueuedAbort;
          }
          queue.push(task);
        }
      });
    },

    /**
     * Pre-warms `count` workers during browser idle time.
     * @param {number} [count=1]
     */
    preWarm(count = 1) {
      if (typeof Worker === 'undefined') return;
      const target = Math.min(count, maxSize);
      while (slots.length < target) {
        spawnSlot();
      }
    },

    terminateAll() {
      while (queue.length > 0) {
        const t = queue.shift();
        if (t.signal && t.abortListener) {
          t.signal.removeEventListener('abort', t.abortListener);
          t.abortListener = null;
        }
        t.reject(AppError.cancellation('Worker pool terminated.'));
      }
      // Snapshot because detachAndTerminateWorker splices from `slots`
      const activeSlots = slots.slice();
      for (const slot of activeSlots) {
        const activeTask = slot.currentTask;
        if (activeTask) {
          cleanupTask(slot, activeTask);
          activeTask.reject(AppError.cancellation('Worker pool terminated.'));
        }
        detachAndTerminateWorker(slot);
      }
      slots.length = 0;
    },
  };
}
