import { StatusBadge } from "@/components/shared/StatusBadge";
import { RemoveBackgroundWorkbench } from "@/components/converter/RemoveBackgroundWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Remove background",
  description:
    "Isolate subjects from standalone photos onto a transparent PNG or WebP background using the shared local segmentation provider.",
  alternates: { canonical: buildCanonicalUrl("/tools/remove-background") },
  robots: { index: false, follow: true },
};

export default function RemoveBackgroundPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Remove background" path="/tools/remove-background" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Remove background
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Remove backgrounds locally and export a real transparent PNG or WebP with checkerboard,
          white, and dark preview backdrops. Shares the same local segmentation provider as Change
          background.
        </p>
      </div>

      <RemoveBackgroundWorkbench />
    </div>
  );
}
