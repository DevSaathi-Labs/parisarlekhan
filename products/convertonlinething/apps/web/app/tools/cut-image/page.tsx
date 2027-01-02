import { StatusBadge } from "@/components/shared/StatusBadge";
import { CutImageWorkbench } from "@/components/converter/CutImageWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Cut image",
  description:
    "Crop standalone raster images to exact pixel dimensions or aspect ratios while preserving alpha and color profiles.",
  alternates: { canonical: buildCanonicalUrl("/tools/cut-image") },
  robots: { index: false, follow: true },
};

export default function CutImagePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Cut image" path="/tools/cut-image" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Cut image
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Crop a standalone image to exact pixel dimensions or aspect-ratio presets with drag positioning and EXIF-aware bounds.
        </p>
      </div>

      <CutImageWorkbench />
    </div>
  );
}
