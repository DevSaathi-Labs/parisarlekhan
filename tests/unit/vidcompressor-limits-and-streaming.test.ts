import { describe, expect, it } from 'vitest';
import {
  MAX_IN_MEMORY_OUTPUT_BYTES,
  MAX_VIDEO_INPUT_BYTES,
  STREAM_TARGET_CHUNK_BYTES,
  getMaxInputBytes,
} from '@/features/vidcompressor/config/presets';
import { VidCompressorError } from '@/features/vidcompressor/model/errors';
import { runVideoCompression } from '@/features/vidcompressor/services/compression-engine';

describe('VidCompressor 250 MiB / 1 GiB size limit boundaries', () => {
  it('defines exact binary byte constants (250 MiB and 1 GiB)', () => {
    expect(MAX_IN_MEMORY_OUTPUT_BYTES).toBe(262_144_000);
    expect(MAX_VIDEO_INPUT_BYTES).toBe(1_073_741_824);
    expect(STREAM_TARGET_CHUNK_BYTES).toBe(8 * 1024 * 1024);
  });

  it('selects 250 MiB fallback vs 1 GiB direct-to-disk limit dynamically', () => {
    expect(getMaxInputBytes(false)).toBe(262_144_000);
    expect(getMaxInputBytes(true)).toBe(1_073_741_824);
  });

  it('validates exact boundary file sizes against active browser limit', () => {
    const cases = [
      { size: MAX_IN_MEMORY_OUTPUT_BYTES - 1, streaming: false, allowed: true },
      { size: MAX_IN_MEMORY_OUTPUT_BYTES, streaming: false, allowed: true },
      { size: MAX_IN_MEMORY_OUTPUT_BYTES + 1, streaming: false, allowed: false },
      { size: 500 * 1024 * 1024, streaming: false, allowed: false },
      { size: 500 * 1024 * 1024, streaming: true, allowed: true },
      { size: MAX_VIDEO_INPUT_BYTES - 1, streaming: true, allowed: true },
      { size: MAX_VIDEO_INPUT_BYTES, streaming: true, allowed: true },
      { size: MAX_VIDEO_INPUT_BYTES + 1, streaming: true, allowed: false },
    ];
    for (const c of cases) {
      expect(c.size <= getMaxInputBytes(c.streaming)).toBe(c.allowed);
    }
  });

  it('rejects files exceeding 1 GiB before inspection or conversion begins', async () => {
    const over1GiB = new File(['x'], 'over-limit.mp4', { type: 'video/mp4' });
    Object.defineProperty(over1GiB, 'size', { value: MAX_VIDEO_INPUT_BYTES + 1 });
    await expect(
      runVideoCompression(over1GiB, { presetId: 'balanced', targetContainer: 'mp4' }),
    ).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' });
  });

  it('accepts a mocked 1 GiB boundary size up to the inspection/capability gate without throwing FILE_TOO_LARGE', async () => {
    const exact1GiB = new File(['x'], 'exact-1gib.mp4', { type: 'video/mp4' });
    Object.defineProperty(exact1GiB, 'size', { value: MAX_VIDEO_INPUT_BYTES });
    try {
      await runVideoCompression(exact1GiB, { presetId: 'balanced', targetContainer: 'mp4' });
      expect.unreachable('Expected Node environment without WebCodecs to reject');
    } catch (err) {
      expect(err).toBeInstanceOf(VidCompressorError);
      expect((err as VidCompressorError).code).not.toBe('FILE_TOO_LARGE');
    }
  });
});
