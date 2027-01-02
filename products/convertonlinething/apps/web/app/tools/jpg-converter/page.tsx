import { StatusBadge } from "@/components/shared/StatusBadge";
import { ImageConverterWorkbench } from "@/components/converter/ImageConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "JPG Converter",
  description:
    "Convert supported standalone image formats to and from JPG with explicit alpha flattening and quality control.",
  alternates: { canonical: buildCanonicalUrl("/tools/jpg-converter") },
  robots: { index: false, follow: true },
};

export default function JpgConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="JPG Converter" path="/tools/jpg-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            JPG Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Convert PNG, WebP, BMP, TIFF and GIF images to JPG (or JPG to other formats) with explicit matte-color alpha flattening and frame selection.
        </p>
      </div>

      <ImageConverterWorkbench primaryFormat="jpeg" />
    </div>
  );
}
