import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import { ToolsDirectoryClient } from '@/components/tools/tools-directory-client.jsx';

export const metadata = buildPageMetadata({
  title: 'Private, Browser-Based PDF Tools',
  description:
    'Free private, browser-based PDF tools: merge, split, compress, rotate, edit, and convert PDFs to Word or JPG with zero uploads.',
  path: '/tools',
  ogImage: '/og-image.jpg',
});

export default function ToolsDirectoryPage() {
  return <ToolsDirectoryClient />;
}
