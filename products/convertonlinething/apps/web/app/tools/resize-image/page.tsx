import { StatusBadge } from "@/components/shared/StatusBadge";
import { ResizeImageWorkbench } from "@/components/converter/ResizeImageWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Resize image",
  description:
    "Scale standalone images by exact pixels or percentage with Lanczos resampling and aspect-ratio lock enabled by default.",
  alternates: { canonical: buildCanonicalUrl("/tools/resize-image") },
  robots: { index: false, follow: true },
};

export default function ResizeImagePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Resize image" path="/tools/resize-image" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Resize image
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Scale standalone raster images cleanly with high-quality Lanczos resampling, aspect-ratio lock, and exact fit or fill modes.
        </p>
      </div>

      <ResizeImageWorkbench />
    </div>
  );
}
