import { describe, expect, it, vi } from 'vitest';
import { runLighthouseWithRetry } from '../../scripts/lighthouse-retry.mjs';

describe('Lighthouse transient navigation retries', () => {
  it('retries NO_NAVSTART and returns the successful run', async () => {
    const successfulResult = { lhr: {} };
    const runLighthouse = vi
      .fn()
      .mockResolvedValueOnce({ lhr: { runtimeError: { code: 'NO_NAVSTART' } } })
      .mockResolvedValueOnce(successfulResult);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(runLighthouseWithRetry(runLighthouse, '/tools/merge-pdf', {})).resolves.toBe(
      successfulResult
    );
    expect(runLighthouse).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('stops after the retry limit when NO_NAVSTART persists', async () => {
    const failedResult = {
      lhr: { runtimeError: { message: 'Trace failed (NO_NAVSTART)' } },
    };
    const runLighthouse = vi.fn().mockResolvedValue(failedResult);
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(runLighthouseWithRetry(runLighthouse, '/tools/merge-pdf', {})).resolves.toBe(
      failedResult
    );
    expect(runLighthouse).toHaveBeenCalledTimes(3);
    vi.restoreAllMocks();
  });

  it('does not retry other Lighthouse runtime errors', async () => {
    const failedResult = { lhr: { runtimeError: { code: 'OTHER_ERROR' } } };
    const runLighthouse = vi.fn().mockResolvedValue(failedResult);

    await expect(runLighthouseWithRetry(runLighthouse, '/tools/merge-pdf', {})).resolves.toBe(
      failedResult
    );
    expect(runLighthouse).toHaveBeenCalledOnce();
  });
});
