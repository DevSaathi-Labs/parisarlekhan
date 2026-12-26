import { describe, it, expect, vi, afterEach } from 'vitest';
import { createWorkerPool } from '@/workers/worker-pool.js';
import { getEngineKindForSlug, resolveToolSlug } from '@/utils/prefetch-engine.js';
import { COMPRESS_PRESETS } from '@/utils/compress-presets.js';
import { computeRedactRect } from '@/utils/redact-geometry.js';

class MockWorker {
  constructor() {
    this.terminated = false;
    this.onmessage = null;
    this.onerror = null;
    this.onmessageerror = null;
    this.posted = [];
  }
  postMessage(msg) {
    this.posted.push(msg);
  }
  terminate() {
    this.terminated = true;
  }
}

afterEach(() => {
  vi.useRealTimers();
});

describe('Worker pool teardown & pure helper boundaries', () => {
  it('rejects active in-flight tasks and clears queued abort listeners on terminateAll()', async () => {
    const spawned = [];
    const pool = createWorkerPool(
      () => {
        const w = new MockWorker();
        spawned.push(w);
        return w;
      },
      { maxSize: 1, name: 'test-pool' }
    );

    const ac = new AbortController();
    const activePromise = pool.run('op-active', {}, { timeoutMs: 0 });
    const queuedPromise = pool.run('op-queued', {}, { signal: ac.signal, timeoutMs: 0 });

    pool.terminateAll();

    await expect(activePromise).rejects.toThrow(/terminated/i);
    await expect(queuedPromise).rejects.toThrow(/terminated/i);
    expect(spawned[0].terminated).toBe(true);
  });

  it('clears timeout timers on active abort and detaches handlers', async () => {
    vi.useFakeTimers();
    const spawned = [];
    const pool = createWorkerPool(
      () => {
        const w = new MockWorker();
        spawned.push(w);
        return w;
      },
      { maxSize: 1, name: 'abort-pool' }
    );

    const ac = new AbortController();
    const promise = pool.run('op-slow', {}, { signal: ac.signal, timeoutMs: 30_000 });
    expect(vi.getTimerCount()).toBe(1);

    ac.abort();
    await expect(promise).rejects.toMatchObject({
      category: 'CANCELLATION',
      diagnosticCode: 'ERR_CANCELLED',
    });
    expect(vi.getTimerCount()).toBe(0);
    expect(spawned[0].terminated).toBe(true);
    expect(spawned[0].onmessage).toBeNull();
    expect(spawned[0].onerror).toBeNull();
    expect(spawned[0].onmessageerror).toBeNull();
  });

  it('rejects cleanly with ERR_WORKER_MESSAGE_ERROR on structured-clone failures', async () => {
    const spawned = [];
    const pool = createWorkerPool(
      () => {
        const w = new MockWorker();
        spawned.push(w);
        return w;
      },
      { maxSize: 1, name: 'msgerror-pool' }
    );

    const promise = pool.run('op-clone-fail', {}, { timeoutMs: 0 });
    spawned[0].onmessageerror({});

    await expect(promise).rejects.toMatchObject({
      category: 'PROCESSING',
      diagnosticCode: 'ERR_WORKER_MESSAGE_ERROR',
    });
    expect(spawned[0].terminated).toBe(true);
  });

  it('removes queued abort listener when promoting task to an active slot', async () => {
    const spawned = [];
    const pool = createWorkerPool(
      () => {
        const w = new MockWorker();
        spawned.push(w);
        return w;
      },
      { maxSize: 1, name: 'promote-pool' }
    );

    const p1 = pool.run('op-1', {}, { timeoutMs: 0 });
    const ac2 = new AbortController();
    const removeSpy = vi.spyOn(ac2.signal, 'removeEventListener');
    const p2 = pool.run('op-2', {}, { signal: ac2.signal, timeoutMs: 0 });

    // Complete task 1 so task 2 is promoted from queue to active slot
    const id1 = spawned[0].posted[0].id;
    spawned[0].onmessage({ data: { id: id1, type: 'result', data: { ok: 1 } } });
    await expect(p1).resolves.toEqual({ ok: 1 });

    // Queued listener should have been detached during promotion
    expect(removeSpy).toHaveBeenCalled();

    // Aborting task 2 while active should reject cleanly once and terminate worker
    ac2.abort();
    await expect(p2).rejects.toMatchObject({
      category: 'CANCELLATION',
      diagnosticCode: 'ERR_CANCELLED',
    });
    expect(spawned[0].terminated).toBe(true);
  });

  it('routes engine kinds and resolves route slugs cleanly without pulling heavy libs', () => {
    expect(getEngineKindForSlug('merge-pdf')).toBe('pdf-lib');
    expect(getEngineKindForSlug('pdf-to-word')).toBe('pdfjs-office');
    expect(getEngineKindForSlug('pdf-to-jpg')).toBe('pdfjs-office');
    expect(getEngineKindForSlug('protect-pdf')).toBeNull();
    expect(resolveToolSlug('split-pdf')).toBe('split-pdf');
    expect(resolveToolSlug()).toBeNull();
  });

  it('exposes pure COMPRESS_PRESETS and computeRedactRect geometry', () => {
    expect(COMPRESS_PRESETS.recommended.targetDpi).toBe(110);
    expect(COMPRESS_PRESETS.recommended.quality).toBe(0.65);

    const rect = computeRedactRect(600, 800, {
      xPercent: 50,
      yPercent: 50,
      widthPercent: 50,
      heightPercent: 25,
    });
    expect(rect).toEqual({ x: 150, y: 300, width: 300, height: 200 });
  });
});
