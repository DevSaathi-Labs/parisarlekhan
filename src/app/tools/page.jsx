import {
  PAGE_SEO,
  buildBreadcrumbJsonLd,
  buildSoftwareAppJsonLd,
  serializeJsonLd,
} from '@/lib/seo.js';
import { buildPageMetadata } from '@/config/site.js';
import { ToolsDirectoryClient } from '@/components/tools/tools-directory-client.jsx';

export const metadata = {
  ...buildPageMetadata({
    title: PAGE_SEO.parisarlekhan.title,
    description: PAGE_SEO.parisarlekhan.description,
    path: PAGE_SEO.parisarlekhan.path,
  }),
  title: {
    absolute: PAGE_SEO.parisarlekhan.title,
  },
};

export default function ToolsDirectoryPage() {
  const jsonLd = [
    buildSoftwareAppJsonLd('parisarlekhan'),
    buildBreadcrumbJsonLd([
      { name: 'Home', url: '/' },
      { name: 'ParisarLekhan', url: '/tools' },
    ]),
  ].filter(Boolean);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <ToolsDirectoryClient />
    </>
  );
}
