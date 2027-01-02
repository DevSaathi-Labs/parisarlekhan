import { StatusBadge } from "@/components/shared/StatusBadge";
import { ImageConverterWorkbench } from "@/components/converter/ImageConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "PNG Converter",
  description:
    "Convert supported standalone image formats to lossless PNG (preserving transparency) or convert PNG to other formats.",
  alternates: { canonical: buildCanonicalUrl("/tools/png-converter") },
  robots: { index: false, follow: true },
};

export default function PngConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="PNG Converter" path="/tools/png-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            PNG Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Convert images to lossless PNG with transparency preserved by default, or convert PNG to JPG, WebP, BMP, TIFF or GIF. Note: converting from a lossy source (such as JPG) does not restore lost detail.
        </p>
      </div>

      <ImageConverterWorkbench primaryFormat="png" />
    </div>
  );
}
