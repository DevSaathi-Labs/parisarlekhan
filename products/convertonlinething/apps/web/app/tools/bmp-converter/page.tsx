import { StatusBadge } from "@/components/shared/StatusBadge";
import { ImageConverterWorkbench } from "@/components/converter/ImageConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "BMP Converter",
  description:
    "Convert supported standalone image formats to and from BMP with explicit alpha flattening and frame selection.",
  alternates: { canonical: buildCanonicalUrl("/tools/bmp-converter") },
  robots: { index: false, follow: true },
};

export default function BmpConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="BMP Converter" path="/tools/bmp-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            BMP Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Convert standalone images to uncompressed BMP (or BMP to PNG, JPG, WebP, TIFF, GIF). Note: BMP produces larger files and flattens transparency onto your chosen matte color.
        </p>
      </div>

      <ImageConverterWorkbench primaryFormat="bmp" />
    </div>
  );
}
