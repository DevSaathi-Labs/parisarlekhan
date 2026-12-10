/**
 * @fileoverview Lightweight performance instrumentation using performance.mark / performance.measure.
 * Exposes window.__perf in browser environments and logs stage timings to the console.
 * Strictly observational: never alters operation behavior, inputs, or error propagation.
 */

const MAX_STORED_ENTRIES = 2000;

function getPerfApi() {
  if (typeof globalThis !== 'undefined' && globalThis.performance) {
    return globalThis.performance;
  }
  return null;
}

function getStore() {
  if (typeof window === 'undefined') {
    return null;
  }
  if (!window.__perf) {
    const entries = [];
    window.__perf = {
      enabled: true,
      entries,
      getByOp(op) {
        return entries.filter((e) => e.op === op);
      },
      summary() {
        const grouped = {};
        for (const e of entries) {
          const key = `${e.op}:${e.stage}`;
          if (!grouped[key]) {
            grouped[key] = { op: e.op, stage: e.stage, count: 0, totalMs: 0, maxMs: 0, lastMs: 0 };
          }
          const g = grouped[key];
          g.count += 1;
          g.totalMs += e.durationMs;
          g.maxMs = Math.max(g.maxMs, e.durationMs);
          g.lastMs = e.durationMs;
        }
        return Object.values(grouped).map((g) => ({
          ...g,
          avgMs: Math.round((g.totalMs / g.count) * 100) / 100,
          totalMs: Math.round(g.totalMs * 100) / 100,
          maxMs: Math.round(g.maxMs * 100) / 100,
          lastMs: Math.round(g.lastMs * 100) / 100,
        }));
      },
      clear() {
        entries.length = 0;
        const p = getPerfApi();
        if (p && typeof p.clearMarks === 'function') {
          try {
            p.clearMarks();
            p.clearMeasures();
          } catch {
            // ignore
          }
        }
      },
    };
  }
  return window.__perf;
}

let seq = 0;

/**
 * Starts a performance mark for an operation stage.
 * @param {string} op - Operation or subsystem name (e.g. 'merge', 'pdf-preview').
 * @param {'library_load' | 'file_read' | 'parse' | 'process' | 'save' | 'download'} stage
 * @returns {{ op: string, stage: string, startMark: string, startTime: number } | null}
 */
export function perfStart(op, stage) {
  const store = getStore();
  if (store && !store.enabled) return null;

  const p = getPerfApi();
  if (!p || typeof p.now !== 'function') return null;

  const id = ++seq;
  const startMark = `pl:${op}:${stage}:start:${id}`;
  const startTime = p.now();

  if (typeof p.mark === 'function') {
    try {
      p.mark(startMark);
    } catch {
      // ignore
    }
  }

  return { op, stage, startMark, startTime, id };
}

/**
 * Ends a performance mark, records a performance.measure, logs to console, and stores on window.__perf.
 * @param {{ op: string, stage: string, startMark: string, startTime: number, id: number } | null} token
 * @param {Record<string, unknown>} [meta]
 */
export function perfEnd(token, meta) {
  if (!token) return;
  const p = getPerfApi();
  if (!p || typeof p.now !== 'function') return;

  const endTime = p.now();
  const endMark = `pl:${token.op}:${token.stage}:end:${token.id}`;
  const measureName = `pl:${token.op}:${token.stage}`;
  let durationMs = endTime - token.startTime;

  if (typeof p.mark === 'function' && typeof p.measure === 'function') {
    try {
      p.mark(endMark);
      const m = p.measure(measureName, token.startMark, endMark);
      if (m && typeof m.duration === 'number') {
        durationMs = m.duration;
      }
      p.clearMarks(token.startMark);
      p.clearMarks(endMark);
    } catch {
      // ignore
    }
  }

  const roundedMs = Math.round(durationMs * 100) / 100;
  const entry = {
    op: token.op,
    stage: token.stage,
    durationMs: roundedMs,
    startTime: Math.round(token.startTime * 100) / 100,
    timestamp: Date.now(),
    ...(meta ? { meta } : {}),
  };

  const store = getStore();
  if (store) {
    if (store.entries.length >= MAX_STORED_ENTRIES) {
      store.entries.shift();
    }
    store.entries.push(entry);
  }

  if (typeof window !== 'undefined' && typeof console !== 'undefined') {
    if (meta) {
      console.info(`[perf] ${token.op} | ${token.stage}: ${roundedMs}ms`, meta);
    } else {
      console.info(`[perf] ${token.op} | ${token.stage}: ${roundedMs}ms`);
    }
  }
}

/**
 * Measures an async function for a given operation and stage.
 * @template T
 * @param {string} op
 * @param {'library_load' | 'file_read' | 'parse' | 'process' | 'save' | 'download'} stage
 * @param {() => Promise<T>} fn
 * @param {Record<string, unknown>} [meta]
 * @returns {Promise<T>}
 */
export async function measureAsync(op, stage, fn, meta) {
  const token = perfStart(op, stage);
  let status = 'ok';
  try {
    return await fn();
  } catch (err) {
    status = 'error';
    throw err;
  } finally {
    perfEnd(token, meta ? { ...meta, status } : { status });
  }
}

/**
 * Measures a synchronous function for a given operation and stage.
 * @template T
 * @param {string} op
 * @param {'library_load' | 'file_read' | 'parse' | 'process' | 'save' | 'download'} stage
 * @param {() => T} fn
 * @param {Record<string, unknown>} [meta]
 * @returns {T}
 */
export function measureSync(op, stage, fn, meta) {
  const token = perfStart(op, stage);
  let status = 'ok';
  try {
    return fn();
  } catch (err) {
    status = 'error';
    throw err;
  } finally {
    perfEnd(token, meta ? { ...meta, status } : { status });
  }
}
