import { describe, it, expect } from 'vitest';
import { BufferTarget, EncodedPacket, EncodedVideoPacketSource, Mp4OutputFormat, Output } from 'mediabunny';
import { inspectVideoFile } from '@/features/vidcompressor/services/video-inspector';

// Minimal Annex B / AVCC dummy keyframe packet bytes for container muxing inspection
async function buildRealMp4Blob(): Promise<Blob> {
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const videoSource = new EncodedVideoPacketSource('avc');
  output.addVideoTrack(videoSource);
  await output.start();
  // Minimal valid-looking SPS/PPS decoderConfig for MP4 avcC box
  const decoderConfig: VideoDecoderConfig = {
    codec: 'avc1.42001e',
    codedWidth: 640,
    codedHeight: 360,
    description: new Uint8Array([
      1, 66, 0, 30, 255, 225, 0, 8, 103, 66, 0, 30, 154, 116, 5, 1, 1, 0, 4, 104, 206, 60, 128,
    ]),
  };
  await videoSource.add(new EncodedPacket(new Uint8Array([0, 0, 0, 2, 101, 0]), 'key', 0, 0.5), {
    decoderConfig,
  });
  await videoSource.add(new EncodedPacket(new Uint8Array([0, 0, 0, 2, 65, 0]), 'delta', 0.5, 0.5));
  await output.finalize();
  return new Blob([target.buffer!], { type: 'video/mp4' });
}

describe('VidCompressor — Video Inspection Integration', () => {
  it('rejects empty files and disguised non-video files despite .mp4 extension', async () => {
    const empty = new File([], 'empty.mp4', { type: 'video/mp4' });
    await expect(inspectVideoFile(empty)).rejects.toMatchObject({ code: 'INVALID_VIDEO_FILE' });

    const disguised = new File([new TextEncoder().encode('not-a-real-mp4')], 'fake.mp4', {
      type: 'video/mp4',
    });
    await expect(inspectVideoFile(disguised)).rejects.toMatchObject({ code: 'INVALID_VIDEO_FILE' });
  });

  it('extracts structured metadata from a real Mediabunny-muxed MP4 file', async () => {
    const mp4Blob = await buildRealMp4Blob();
    const mp4File = new File([mp4Blob], 'sample.mp4', { type: 'video/mp4' });

    const meta = await inspectVideoFile(mp4File);
    expect(meta.filename).toBe('sample.mp4');
    expect(meta.containerFormat).toBe('MP4');
    expect(meta.videoCodec).toBe('avc');
    expect(meta.width).toBe(640);
    expect(meta.height).toBe(360);
    expect(meta.durationSeconds).toBeGreaterThan(0);
    expect(meta.hasAudio).toBe(false);
    expect(meta.audioCodec).toBe('none');
  });
});
