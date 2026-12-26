import { describe, expect, it } from 'vitest';
import {
  getResolutionBounds,
  getValidResolutionChoices,
  isValidResolutionChoice,
  resolveTargetDimensions,
} from '@/features/vidcompressor/config/presets';
import { runVideoCompression } from '@/features/vidcompressor/services/compression-engine';
import type { ResolutionChoice } from '@/features/vidcompressor/config/presets';

describe('VidCompressor dynamic output resolution utility', () => {
  it('computes orientation-aware bounding dimensions for landscape, portrait, and square', () => {
    expect(getResolutionBounds(1920, 1080, '720p')).toEqual({ label: '720p', maxWidth: 1280, maxHeight: 720 });
    expect(getResolutionBounds(1080, 1920, '720p')).toEqual({ label: '720p', maxWidth: 720, maxHeight: 1280 });
    expect(getResolutionBounds(1080, 1080, '720p')).toEqual({ label: '720p', maxWidth: 720, maxHeight: 720 });
  });

  it('matches Phase 4 dynamic availability examples exactly', () => {
    // Example A: 1920x1080
    const exA = getValidResolutionChoices(1920, 1080);
    expect(exA.map((o) => [o.id, o.valid])).toEqual([
      ['original', true],
      ['1080p', true],
      ['720p', true],
      ['480p', true],
    ]);
    expect(exA[0].label).toBe('Original (1920 × 1080)');

    // Example B: 1280x720
    const exB = getValidResolutionChoices(1280, 720);
    expect(exB.map((o) => [o.id, o.valid])).toEqual([
      ['original', true],
      ['1080p', false],
      ['720p', true],
      ['480p', true],
    ]);

    // Example C: 360x640 portrait
    const exC = getValidResolutionChoices(360, 640);
    expect(exC.map((o) => [o.id, o.valid])).toEqual([
      ['original', true],
      ['1080p', false],
      ['720p', false],
      ['480p', false],
    ]);
  });

  it('scales landscape, portrait, and square without upscaling and aligns to even integers', () => {
    expect(resolveTargetDimensions(1920, 1080, 'balanced', '720p')).toEqual({
      width: 1280,
      height: 720,
      scaled: true,
    });
    expect(resolveTargetDimensions(1920, 1080, 'balanced', '480p')).toEqual({
      width: 852,
      height: 480,
      scaled: true,
    });
    expect(resolveTargetDimensions(1080, 1920, 'balanced', '720p')).toEqual({
      width: 720,
      height: 1280,
      scaled: true,
    });
    expect(resolveTargetDimensions(1080, 1920, 'balanced', '480p')).toEqual({
      width: 480,
      height: 852,
      scaled: true,
    });
    expect(resolveTargetDimensions(1080, 1080, 'balanced', '480p')).toEqual({
      width: 480,
      height: 480,
      scaled: true,
    });
    expect(resolveTargetDimensions(853, 481, 'balanced', 'original')).toEqual({
      width: 852,
      height: 480,
      scaled: true,
    });
  });

  it('handles invalid/zero dimensions safely without throwing', () => {
    const invalid = getValidResolutionChoices(0, 0);
    expect(invalid[0].valid).toBe(true);
    expect(invalid.slice(1).every((o) => !o.valid)).toBe(true);
    expect(isValidResolutionChoice('720p')).toBe(true);
    expect(isValidResolutionChoice('4k')).toBe(false);
  });

  it('rejects unknown resolution choices passed into compression engine', async () => {
    const file = new File([new Uint8Array(24)], 'tiny.mp4', { type: 'video/mp4' });
    await expect(
      runVideoCompression(file, {
        presetId: 'balanced',
        targetContainer: 'mp4',
        resolution: '8k' as unknown as ResolutionChoice,
      }),
    ).rejects.toThrow();
  });
});
