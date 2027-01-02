import { StatusBadge } from "@/components/shared/StatusBadge";
import { BlurImageWorkbench } from "@/components/converter/BlurImageWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Blur image",
  description:
    "Soften standalone raster images with adjustable Gaussian blur while preserving dimensions, alpha and color profiles.",
  alternates: { canonical: buildCanonicalUrl("/tools/blur-image") },
  robots: { index: false, follow: true },
};

export default function BlurImagePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Blur image" path="/tools/blur-image" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Blur image
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Soften standalone images with adjustable Gaussian blur strength, before/after preview, and alpha/ICC profile preservation.
        </p>
      </div>

      <BlurImageWorkbench />
    </div>
  );
}
