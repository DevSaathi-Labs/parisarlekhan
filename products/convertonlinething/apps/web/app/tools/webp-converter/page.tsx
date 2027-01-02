import { StatusBadge } from "@/components/shared/StatusBadge";
import { ImageConverterWorkbench } from "@/components/converter/ImageConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "WEBP Converter",
  description:
    "Convert supported standalone image formats to and from WebP with quality control, alpha preservation and frame selection.",
  alternates: { canonical: buildCanonicalUrl("/tools/webp-converter") },
  robots: { index: false, follow: true },
};

export default function WebpConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="WEBP Converter" path="/tools/webp-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            WEBP Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Convert standalone images to WebP (with quality control and transparency preserved) or convert WebP to PNG, JPG, TIFF, BMP or GIF with explicit frame selection for multi-frame files.
        </p>
      </div>

      <ImageConverterWorkbench primaryFormat="webp" />
    </div>
  );
}
