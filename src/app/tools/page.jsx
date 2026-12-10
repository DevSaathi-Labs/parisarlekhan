import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import { ToolsDirectoryClient } from '@/components/tools/tools-directory-client.jsx';

export const metadata = buildPageMetadata({
  title: `All PDF & Document Tools — ${SITE_CONFIG.name}`,
  description:
    'Browse 24 privacy-first, browser-only PDF tools: merge, split, compress, rotate, convert to Word/PowerPoint/Excel, OCR, and more.',
  path: '/tools',
  ogImage: '/og-image.jpg',
});

export default function ToolsDirectoryPage() {
  return <ToolsDirectoryClient />;
}
