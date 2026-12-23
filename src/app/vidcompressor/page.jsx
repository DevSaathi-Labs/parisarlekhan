import { buildPageMetadata } from '@/config/site.js';
import { VidCompressorWorkspace } from '@/features/vidcompressor/components/vidcompressor-workspace';

export const metadata = buildPageMetadata({
  title: 'VidCompressor — DevSaathi Labs',
  description:
    'Compress MP4, MOV, WebM, and MKV videos locally in your browser using WebCodecs. Your files never leave your device.',
  path: '/vidcompressor',
});

export default function VidCompressorPage() {
  return <VidCompressorWorkspace />;
}
