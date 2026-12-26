import { describe, it, expect } from 'vitest';
import { createWorkerPool } from '@/workers/worker-pool.js';
import { getEngineKindForSlug } from '@/utils/prefetch-engine.js';
import { COMPRESS_PRESETS } from '@/utils/compress-presets.js';
import { computeRedactRect } from '@/utils/redact-geometry.js';

class MockWorker {
  constructor() {
    this.terminated = false;
    this.onmessage = null;
    this.onerror = null;
  }
  postMessage() {
    // intentionally leave in-flight to test termination/abort
  }
  terminate() {
    this.terminated = true;
  }
}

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

  it('routes engine kinds cleanly without pulling heavy libs', () => {
    expect(getEngineKindForSlug('merge-pdf')).toBe('pdf-lib');
    expect(getEngineKindForSlug('pdf-to-word')).toBe('pdfjs-office');
    expect(getEngineKindForSlug('pdf-to-jpg')).toBe('pdfjs-office');
    expect(getEngineKindForSlug('protect-pdf')).toBeNull();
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
